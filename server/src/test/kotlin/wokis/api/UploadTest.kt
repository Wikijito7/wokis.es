package wokis.api

import io.ktor.client.HttpClient
import io.ktor.client.request.delete
import io.ktor.client.request.forms.MultiPartFormDataContent
import io.ktor.client.request.forms.formData
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.client.statement.readRawBytes
import io.ktor.http.ContentType
import io.ktor.http.Headers
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.server.testing.ApplicationTestBuilder
import io.ktor.server.testing.testApplication
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Files
import java.nio.file.Path
import java.util.Base64
import java.util.UUID

/**
 * Tests for upload management in [Application.module]:
 *
 * - `POST /admin/uploads` (authenticated multipart upload, extension + magic-byte validation, size cap)
 * - `GET /uploads/{name}` (public serving with hardened headers and strict name validation)
 * - `DELETE /admin/uploads/{name}` (authenticated removal)
 *
 * Each test injects [AppConfig] with a database and uploads directory under JUnit's [TempDir],
 * so no environment variables are read or mutated.
 */
class UploadTest {

    @TempDir
    lateinit var tempDir: Path

    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
        classDiscriminator = "type"
    }

    private val uploadsRoot: Path
        get() = tempDir.resolve("uploads")

    private fun testConfig(): AppConfig = AppConfig(
        dbPath = tempDir.resolve("projects.db").toString(),
        adminPassword = TEST_PASSWORD,
        sessionSecret = TEST_SESSION_SECRET,
        uploadsDir = uploadsRoot.toString(),
    )

    private fun withTestApp(block: suspend ApplicationTestBuilder.() -> Unit) {
        testApplication {
            application { module(testConfig()) }
            block()
        }
    }

    private suspend fun HttpClient.login(): String {
        val response = post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody("""{"password":"$TEST_PASSWORD"}""")
        }
        assertEquals(HttpStatusCode.OK, response.status, "login should succeed: ${response.bodyAsText()}")
        val setCookie = response.headers.getAll(HttpHeaders.SetCookie).orEmpty()
            .firstOrNull { it.startsWith("$COOKIE_NAME=", ignoreCase = true) }
        assertNotNull(setCookie, "login response should set the $COOKIE_NAME cookie")
        return setCookie!!.substringBefore(';').trim()
    }

    private fun multipartFile(
        filename: String,
        bytes: ByteArray,
        contentType: String = "application/octet-stream",
    ): MultiPartFormDataContent = MultiPartFormDataContent(
        formData {
            append(
                "file",
                bytes,
                Headers.build {
                    append(HttpHeaders.ContentType, contentType)
                    append(
                        HttpHeaders.ContentDisposition,
                        "form-data; name=\"file\"; filename=\"$filename\"",
                    )
                },
            )
        },
    )

    private suspend fun HttpClient.upload(
        filename: String,
        bytes: ByteArray,
        cookie: String?,
        contentType: String = "application/octet-stream",
    ): HttpResponse = post("/admin/uploads") {
        if (cookie != null) header(HttpHeaders.Cookie, cookie)
        setBody(multipartFile(filename, bytes, contentType))
    }

    private suspend fun HttpResponse.errorMessage(): String? =
        Json.parseToJsonElement(bodyAsText()).jsonObject["error"]?.jsonPrimitive?.contentOrNull

    private fun uploadsDirCount(): Int =
        if (Files.isDirectory(uploadsRoot)) {
            Files.list(uploadsRoot).use { stream -> stream.count().toInt() }
        } else {
            0
        }

    @Test
    fun `POST admin uploads without cookie returns 401`() = withTestApp {
        val response = client.upload("test.png", ONE_PIXEL_PNG, cookie = null, contentType = "image/png")

        assertEquals(HttpStatusCode.Unauthorized, response.status)
        assertEquals("unauthorized", response.errorMessage())
        assertEquals(0, uploadsDirCount(), "unauthenticated upload must not write any file")
    }

    @Test
    fun `POST admin uploads with valid 1x1 png returns 201 and stores file in uploads dir`() = withTestApp {
        val cookie = client.login()

        val response = client.upload("test.png", ONE_PIXEL_PNG, cookie = cookie, contentType = "image/png")

        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.Created, response.status, "valid png upload should return 201: $body")

        val upload = json.decodeFromString(UploadResponse.serializer(), body)
        assertTrue(
            Regex("^/api/uploads/[0-9a-fA-F-]{36}\\.png$").matches(upload.path),
            "path should be /api/uploads/<uuid>.png, got: ${upload.path}",
        )

        val name = upload.path.substringAfterLast('/')
        // The uuid portion must be a real UUID (the regex allows stray hyphens).
        val uuidPart = name.substringBeforeLast('.')
        assertEquals(uuidPart, UUID.fromString(uuidPart).toString(), "filename should embed a canonical UUID")

        val stored = uploadsRoot.resolve(name)
        assertTrue(Files.isRegularFile(stored), "uploaded file should exist at $stored")
        assertArrayEquals(ONE_PIXEL_PNG, Files.readAllBytes(stored), "stored bytes should match uploaded bytes")
    }

    @Test
    fun `GET uploads serves uploaded png publicly with image content type cache and nosniff headers`() = withTestApp {
        val cookie = client.login()
        val uploadResponse = client.upload("pixel.png", ONE_PIXEL_PNG, cookie = cookie, contentType = "image/png")
        assertEquals(HttpStatusCode.Created, uploadResponse.status)
        val upload = json.decodeFromString(UploadResponse.serializer(), uploadResponse.bodyAsText())
        val name = upload.path.substringAfterLast('/')

        val response = client.get("/uploads/$name")

        assertEquals(HttpStatusCode.OK, response.status)
        val contentType = response.headers[HttpHeaders.ContentType]
        assertNotNull(contentType, "upload response must declare a Content-Type")
        assertEquals(
            ContentType.parse("image/png"),
            ContentType.parse(contentType!!).withoutParameters(),
            "png upload must be served as image/png",
        )
        assertEquals(
            "public, max-age=31536000, immutable",
            response.headers[HttpHeaders.CacheControl],
            "uploads should be served with immutable cache headers",
        )
        assertEquals(
            "nosniff",
            response.headers["X-Content-Type-Options"],
            "uploads should include X-Content-Type-Options: nosniff",
        )
        assertArrayEquals(ONE_PIXEL_PNG, response.readRawBytes(), "served bytes should match uploaded bytes")
    }

    @Test
    fun `GET uploads with invalid name or traversal returns 404 without 500`() = withTestApp {
        val invalidNames = listOf(
            "not-a-uuid.png",
            "00000000-0000-0000-0000-000000000000.exe",
            "00000000-0000-0000-0000-000000000000",
            "..%2F..%2Fetc%2Fpasswd",
            "..%2F..%2Fprojects.db",
            "%2e%2e%2f%2e%2e%2fetc%2fpasswd",
            "00000000-0000-0000-0000-000000000000.png/../../etc/passwd",
        )

        for (name in invalidNames) {
            val response = client.get("/uploads/$name")
            assertEquals(
                HttpStatusCode.NotFound,
                response.status,
                "GET /uploads/$name should return 404, got ${response.status}: ${response.bodyAsText()}",
            )
        }
    }

    @Test
    fun `GET uploads for missing valid uuid filename returns 404`() = withTestApp {
        val missing = "${UUID.randomUUID()}.png"

        val response = client.get("/uploads/$missing")

        assertEquals(HttpStatusCode.NotFound, response.status)
    }

    @Test
    fun `POST admin uploads rejects disallowed extension with 400 unsupported image type`() = withTestApp {
        val cookie = client.login()

        val response = client.upload("notes.txt", ONE_PIXEL_PNG, cookie = cookie, contentType = "text/plain")

        assertEquals(HttpStatusCode.BadRequest, response.status)
        assertEquals("unsupported image type", response.errorMessage())
        assertEquals(0, uploadsDirCount(), "rejected upload must not write any file")
    }

    @Test
    fun `POST admin uploads rejects wrong magic bytes with 400 unsupported image type`() = withTestApp {
        val cookie = client.login()

        val response = client.upload(
            "fake.png",
            "this is definitely not a png file".toByteArray(),
            cookie = cookie,
            contentType = "image/png",
        )

        assertEquals(HttpStatusCode.BadRequest, response.status)
        assertEquals("unsupported image type", response.errorMessage())
        assertEquals(0, uploadsDirCount(), "rejected upload must not write any file")
    }

    @Test
    fun `POST admin uploads rejects file larger than 5 MB with 413 upload too large`() = withTestApp {
        val cookie = client.login()

        val oversized = ByteArray((MAX_UPLOAD_BYTES + 1L).toInt())
        ONE_PIXEL_PNG.copyInto(oversized)

        val response = client.upload("big.png", oversized, cookie = cookie, contentType = "image/png")

        assertEquals(HttpStatusCode.PayloadTooLarge, response.status)
        assertEquals("upload too large", response.errorMessage())
        assertEquals(0, uploadsDirCount(), "oversized upload must not write any file")
    }

    @Test
    fun `POST admin uploads without a file part returns 400 file is required`() = withTestApp {
        val cookie = client.login()

        val response = client.post("/admin/uploads") {
            header(HttpHeaders.Cookie, cookie)
            setBody(
                MultiPartFormDataContent(
                    formData {
                        append("description", "no file attached")
                    },
                ),
            )
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        assertEquals("file is required", response.errorMessage())
    }

    @Test
    fun `DELETE admin uploads without cookie returns 401`() = withTestApp {
        val cookie = client.login()
        val uploadResponse = client.upload("pixel.png", ONE_PIXEL_PNG, cookie = cookie, contentType = "image/png")
        assertEquals(HttpStatusCode.Created, uploadResponse.status)
        val name = json.decodeFromString(UploadResponse.serializer(), uploadResponse.bodyAsText())
            .path.substringAfterLast('/')

        val response = client.delete("/admin/uploads/$name")

        assertEquals(HttpStatusCode.Unauthorized, response.status)
        assertEquals("unauthorized", response.errorMessage())
        assertTrue(Files.exists(uploadsRoot.resolve(name)), "unauthenticated delete must not remove the file")
    }

    @Test
    fun `DELETE admin uploads with cookie returns 204 and removes file`() = withTestApp {
        val cookie = client.login()
        val uploadResponse = client.upload("pixel.png", ONE_PIXEL_PNG, cookie = cookie, contentType = "image/png")
        assertEquals(HttpStatusCode.Created, uploadResponse.status)
        val name = json.decodeFromString(UploadResponse.serializer(), uploadResponse.bodyAsText())
            .path.substringAfterLast('/')
        val stored = uploadsRoot.resolve(name)
        assertTrue(Files.exists(stored), "uploaded file should exist before delete")

        val response = client.delete("/admin/uploads/$name") {
            header(HttpHeaders.Cookie, cookie)
        }

        assertEquals(HttpStatusCode.NoContent, response.status)
        assertFalse(Files.exists(stored), "file should be removed after successful delete")
        assertEquals(HttpStatusCode.NotFound, client.get("/uploads/$name").status)
    }

    @Test
    fun `DELETE admin uploads with unknown or invalid name returns 404`() = withTestApp {
        val cookie = client.login()

        val unknown = client.delete("/admin/uploads/${UUID.randomUUID()}.png") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.NotFound, unknown.status)

        val invalid = client.delete("/admin/uploads/not-a-uuid.png") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.NotFound, invalid.status)
    }

    private companion object {
        const val TEST_PASSWORD = "test-admin-password"
        const val TEST_SESSION_SECRET = "test-session-secret"
        const val COOKIE_NAME = "wokis_admin"

        // Minimal valid 1x1 transparent PNG (signature: 89 50 4E 47 0D 0A 1A 0A).
        val ONE_PIXEL_PNG: ByteArray = Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        )
    }
}
