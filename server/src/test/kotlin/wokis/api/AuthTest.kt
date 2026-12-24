package wokis.api

import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.CookieEncoding
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.http.encodeCookieValue
import io.ktor.server.sessions.SessionTransportTransformerMessageAuthentication
import io.ktor.server.testing.ApplicationTestBuilder
import io.ktor.server.testing.testApplication
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.io.File
import java.nio.file.Files
import java.security.MessageDigest

/**
 * Tests the admin authentication wiring in [Application.module].
 *
 * Each test points [AppConfig.dbPath] at a fresh temporary SQLite file and injects the admin
 * password and session secret directly, so tests never depend on process environment variables.
 */
class AuthTest {

    private lateinit var tempDir: File

    @BeforeEach
    fun setUp() {
        tempDir = Files.createTempDirectory("wokis-auth-test").toFile()
    }

    @AfterEach
    fun tearDown() {
        tempDir.deleteRecursively()
    }

    private fun testConfig(): AppConfig = AppConfig(
        dbPath = File(tempDir, "projects.db").absolutePath,
        adminPassword = PASSWORD,
        sessionSecret = SESSION_SECRET,
    )

    @Test
    fun `login with correct password returns 200 and sets hardened admin cookie`() = testApplication {
        application { module(testConfig()) }

        val response = login(PASSWORD)

        assertEquals(HttpStatusCode.OK, response.status)

        val setCookie = response.headers.setCookies()
            .firstOrNull { it.startsWith("$COOKIE_NAME=", ignoreCase = true) }
        assertNotNull(setCookie, "expected a Set-Cookie header for $COOKIE_NAME")

        val parts = setCookie!!.split(';').map { it.trim() }
        val value = parts.first().substringAfter("=", "")
        assertTrue(value.isNotEmpty(), "admin cookie value must not be empty")
        assertTrue(parts.any { it.equals("HttpOnly", ignoreCase = true) }, "cookie must be HttpOnly: $setCookie")
        assertTrue(parts.any { it.equals("Secure", ignoreCase = true) }, "cookie must be Secure: $setCookie")
        assertTrue(parts.any { it.equals("SameSite=Strict", ignoreCase = true) }, "cookie must be SameSite=Strict: $setCookie")
        assertTrue(parts.any { it.equals("Path=/", ignoreCase = true) }, "cookie must have Path=/: $setCookie")
    }

    @Test
    fun `login with wrong password returns 401 JSON`() = testApplication {
        application { module(testConfig()) }

        val response = login("definitely-not-the-password")

        assertEquals(HttpStatusCode.Unauthorized, response.status)
        assertEquals("invalid credentials", response.errorMessage())
    }

    @Test
    fun `admin projects route without cookie returns 401`() = testApplication {
        application { module(testConfig()) }

        val response = client.get("/admin/projects")

        assertEquals(HttpStatusCode.Unauthorized, response.status)
        assertEquals("unauthorized", response.errorMessage())
    }

    @Test
    fun `admin projects route with valid cookie returns 200`() = testApplication {
        application { module(testConfig()) }

        val loginResponse = login(PASSWORD)
        assertEquals(HttpStatusCode.OK, loginResponse.status)
        val cookie = loginResponse.adminCookie()

        val response = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }

        assertEquals(HttpStatusCode.OK, response.status)
        val body = Json.parseToJsonElement(response.bodyAsText())
        assertTrue(body is kotlinx.serialization.json.JsonArray, "expected a JSON array body, got: $body")
    }

    @Test
    fun `logout clears the admin cookie`() = testApplication {
        application { module(testConfig()) }

        val loginResponse = login(PASSWORD)
        assertEquals(HttpStatusCode.OK, loginResponse.status)
        val cookie = loginResponse.adminCookie()

        val logoutResponse = client.post("/admin/logout") {
            header(HttpHeaders.Cookie, cookie)
        }

        assertEquals(HttpStatusCode.OK, logoutResponse.status)

        val clearCookie = logoutResponse.headers.setCookies()
            .firstOrNull { it.startsWith("$COOKIE_NAME=", ignoreCase = true) }
        assertNotNull(clearCookie, "expected logout to emit a Set-Cookie header for $COOKIE_NAME")

        val parts = clearCookie!!.split(';').map { it.trim() }
        val value = parts.first().substringAfter("=", "")
        assertEquals("", value, "logout cookie value must be empty: $clearCookie")
        assertTrue(
            parts.any { it.equals("Max-Age=0", ignoreCase = true) },
            "logout cookie must expire immediately (Max-Age=0): $clearCookie",
        )
    }

    @Test
    fun `admin session route without cookie returns 200 with authenticated false`() = testApplication {
        application { module(testConfig()) }

        val response = client.get("/admin/session")

        assertEquals(HttpStatusCode.OK, response.status)
        val body = Json.parseToJsonElement(response.bodyAsText()).jsonObject
        val authenticated = body["authenticated"]?.jsonPrimitive?.booleanOrNull
        assertNotNull(authenticated, "expected an 'authenticated' boolean in session body: $body")
        assertEquals(false, authenticated, "session without cookie must not be authenticated")
    }

    @Test
    fun `admin session route with valid cookie returns 200 with authenticated true`() = testApplication {
        application { module(testConfig()) }

        val loginResponse = login(PASSWORD)
        assertEquals(HttpStatusCode.OK, loginResponse.status)
        val cookie = loginResponse.adminCookie()

        val response = client.get("/admin/session") {
            header(HttpHeaders.Cookie, cookie)
        }

        assertEquals(HttpStatusCode.OK, response.status)
        val body = Json.parseToJsonElement(response.bodyAsText()).jsonObject
        val authenticated = body["authenticated"]?.jsonPrimitive?.booleanOrNull
        assertNotNull(authenticated, "expected an 'authenticated' boolean in session body: $body")
        assertEquals(true, authenticated, "session with valid cookie must be authenticated")
    }

    @Test
    fun `repeated failed logins are rate limited with 429`() = testApplication {
        application { module(testConfig()) }

        repeat(5) { attempt ->
            val response = login("wrong-password-$attempt")
            assertEquals(HttpStatusCode.Unauthorized, response.status, "attempt ${attempt + 1} should be 401")
        }

        val limited = login("wrong-password-again")

        assertEquals(HttpStatusCode.TooManyRequests, limited.status)
        assertEquals("too many login attempts", limited.errorMessage())
    }

    @Test
    fun `isValidAdminSession returns false for null session`() {
        assertFalse(isValidAdminSession(null, NOW))
    }

    @Test
    fun `isValidAdminSession returns false when admin flag is false`() {
        val session = AdminSession(admin = false, issuedAt = NOW - ONE_HOUR_MILLIS)
        assertFalse(isValidAdminSession(session, NOW))
    }

    @Test
    fun `isValidAdminSession returns false for zero or negative issuedAt`() {
        assertFalse(isValidAdminSession(AdminSession(admin = true, issuedAt = 0L), NOW))
        assertFalse(isValidAdminSession(AdminSession(admin = true, issuedAt = -1L), NOW))
        assertFalse(isValidAdminSession(AdminSession(admin = true, issuedAt = Long.MIN_VALUE), NOW))
    }

    @Test
    fun `isValidAdminSession returns false when issuedAt is older than eight hours`() {
        val past = AdminSession(admin = true, issuedAt = NOW - EIGHT_HOURS_MILLIS - 1L)
        assertFalse(isValidAdminSession(past, NOW))
        val veryOld = AdminSession(admin = true, issuedAt = NOW - EIGHT_HOURS_MILLIS * 2)
        assertFalse(isValidAdminSession(veryOld, NOW))
    }

    @Test
    fun `isValidAdminSession returns false when issuedAt is in the future`() {
        assertFalse(isValidAdminSession(AdminSession(admin = true, issuedAt = NOW + 1L), NOW))
        assertFalse(isValidAdminSession(AdminSession(admin = true, issuedAt = NOW + ONE_HOUR_MILLIS), NOW))
    }

    @Test
    fun `isValidAdminSession returns true for a valid session issued one hour ago`() {
        val session = AdminSession(admin = true, issuedAt = NOW - ONE_HOUR_MILLIS)
        assertTrue(isValidAdminSession(session, NOW))
    }

    @Test
    fun `isValidAdminSession accepts session at exactly eight hours boundary`() {
        // The current predicate is `age in 0..maxAgeMillis`, so exactly 8h is still accepted (inclusive upper bound).
        // If the contract ever moves to a strict `<` cut-off, this assertion is the one to update.
        val session = AdminSession(admin = true, issuedAt = NOW - EIGHT_HOURS_MILLIS)
        assertTrue(isValidAdminSession(session, NOW))
    }

    @Test
    fun `admin session route with signed but expired cookie returns 200 with authenticated false`() = testApplication {
        application { module(testConfig()) }

        // Forge a cookie with a VALID HMAC signature (same SESSION_SECRET / sha256 key derivation Ktor uses)
        // but an issuedAt older than the 8h session window.
        val expiredIssuedAt = System.currentTimeMillis() - EIGHT_HOURS_MILLIS - ONE_HOUR_MILLIS
        val cookie = signedCookieHeader("""{"admin":true,"issuedAt":$expiredIssuedAt}""")

        val response = client.get("/admin/session") {
            header(HttpHeaders.Cookie, cookie)
        }

        assertEquals(
            HttpStatusCode.OK,
            response.status,
            "expired-but-signed session cookie must not trigger a 401 challenge; body=${response.bodyAsText()}",
        )
        val body = Json.parseToJsonElement(response.bodyAsText()).jsonObject
        val authenticated = body["authenticated"]?.jsonPrimitive?.booleanOrNull
        assertNotNull(authenticated, "expected an 'authenticated' boolean in session body: $body")
        assertEquals(false, authenticated, "expired session cookie must not be authenticated")
    }

    @Test
    fun `admin session route with tampered cookie returns 200 with authenticated false`() = testApplication {
        application { module(testConfig()) }

        val futureIssuedAt = System.currentTimeMillis()
        val raw = """{"admin":true,"issuedAt":$futureIssuedAt}"""
        // Valid payload but broken MAC: last hex char of the signature replaced.
        val badMacCookie = signedCookieHeader(raw, tamperMac = true)
        // Not signed at all (arbitrary junk value).
        val unsignedCookie = "$COOKIE_NAME=${encodeCookieValue(raw, CookieEncoding.URI_ENCODING)}"

        for (cookie in listOf(badMacCookie, unsignedCookie)) {
            val response = client.get("/admin/session") {
                header(HttpHeaders.Cookie, cookie)
            }

            assertEquals(
                HttpStatusCode.OK,
                response.status,
                "tampered cookie must not trigger a 401 challenge; body=${response.bodyAsText()}",
            )
            val body = Json.parseToJsonElement(response.bodyAsText()).jsonObject
            val authenticated = body["authenticated"]?.jsonPrimitive?.booleanOrNull
            assertNotNull(authenticated, "expected an 'authenticated' boolean in session body: $body")
            assertEquals(false, authenticated, "tampered cookie must not be authenticated")
        }
    }

    private suspend fun ApplicationTestBuilder.login(password: String): HttpResponse =
        client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody(buildJsonObject { put("password", password) }.toString())
        }

    private fun io.ktor.http.Headers.setCookies(): List<String> = getAll(HttpHeaders.SetCookie).orEmpty()

    private fun HttpResponse.adminCookie(): String {
        val setCookie = headers.setCookies()
            .firstOrNull { it.startsWith("$COOKIE_NAME=", ignoreCase = true) }
        assertNotNull(setCookie, "expected a Set-Cookie header for $COOKIE_NAME")
        return setCookie!!.substringBefore(';').trim()
    }

    private suspend fun HttpResponse.errorMessage(): String? {
        val body = Json.parseToJsonElement(bodyAsText()).jsonObject
        return body["error"]?.jsonPrimitive?.contentOrNull
    }

    /**
     * Forges a session cookie the same way Ktor's [SessionTransportTransformerMessageAuthentication]
     * does: `"<serialized-session>/<hex HMAC-SHA256>"` with the key `sha256(sessionSecret)`,
     * then URI-encodes the cookie value as the cookie transport does.
     */
    private fun signedCookieHeader(rawValue: String, tamperMac: Boolean = false): String {
        val transformer = SessionTransportTransformerMessageAuthentication(sha256(SESSION_SECRET))
        var signed = transformer.transformWrite(rawValue)
        if (tamperMac) {
            val last = signed.last()
            val replacement = if (last == '0') '1' else '0'
            signed = signed.dropLast(1) + replacement
        }
        return "$COOKIE_NAME=${encodeCookieValue(signed, CookieEncoding.URI_ENCODING)}"
    }

    private fun sha256(value: String): ByteArray =
        MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))

    private companion object {
        const val PASSWORD = "test-admin-password"
        const val SESSION_SECRET = "test-session-secret"
        const val COOKIE_NAME = "wokis_admin"
        const val ONE_HOUR_MILLIS = 60 * 60 * 1000L
        const val EIGHT_HOURS_MILLIS = 8 * ONE_HOUR_MILLIS
        const val NOW = 1_800_000_000_000L
    }
}
