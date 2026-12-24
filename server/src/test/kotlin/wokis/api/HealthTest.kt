package wokis.api

import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.server.testing.testApplication
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

/**
 * Tests for `GET /health`.
 *
 * `Application.module(config)` receives an explicit [AppConfig], so each test injects a fresh
 * temporary SQLite database path via JUnit's [TempDir]. This keeps the module's database
 * isolated per test and never touches real project data.
 */
class HealthTest {

    @TempDir
    lateinit var tempDir: Path

    private fun testConfig() = AppConfig(
        dbPath = tempDir.resolve("projects.db").toString(),
        adminPassword = "test-admin-password",
        sessionSecret = "test-session-secret",
    )

    @Test
    fun `GET health returns 200 with status ok json`() {
        testApplication {
            application { module(testConfig()) }

            val response = client.get("/health")

            assertEquals(HttpStatusCode.OK, response.status)

            val contentType = response.headers[HttpHeaders.ContentType]
            assertNotNull(contentType, "health response must declare a content type")
            assertEquals(
                ContentType.Application.Json,
                ContentType.parse(contentType!!).withoutParameters(),
                "health response must be JSON",
            )

            assertEquals(
                buildJsonObject { put("status", "ok") },
                Json.parseToJsonElement(response.bodyAsText()).jsonObject,
                "health response body must be exactly {\"status\":\"ok\"}",
            )
        }
    }

    @Test
    fun `GET health is accessible without authentication and does not create a session`() {
        testApplication {
            application { module(testConfig()) }

            val response = client.get("/health")

            assertEquals(HttpStatusCode.OK, response.status, "health must not require authentication")
            assertEquals(
                buildJsonObject { put("status", "ok") },
                Json.parseToJsonElement(response.bodyAsText()).jsonObject,
            )

            // The health endpoint is not protected and must not hand out an admin session cookie.
            val setCookies = response.headers.getAll(HttpHeaders.SetCookie)
            assertTrue(
                setCookies.orEmpty().none { it.startsWith("wokis_admin=", ignoreCase = true) },
                "health must not set the wokis_admin session cookie, got: $setCookies",
            )
        }
    }

    @Test
    fun `GET health stays ok for repeated unauthenticated requests`() {
        testApplication {
            application { module(testConfig()) }

            repeat(3) { attempt ->
                val response = client.get("/health")

                assertEquals(HttpStatusCode.OK, response.status, "attempt ${attempt + 1} should return 200")
                assertEquals(
                    buildJsonObject { put("status", "ok") },
                    Json.parseToJsonElement(response.bodyAsText()).jsonObject,
                    "attempt ${attempt + 1} body mismatch",
                )
            }
        }
    }
}
