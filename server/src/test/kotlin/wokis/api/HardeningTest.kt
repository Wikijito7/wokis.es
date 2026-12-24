package wokis.api

import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.server.testing.testApplication
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Files
import java.nio.file.Path
import kotlin.test.assertFailsWith

/**
 * Hardening regression tests for [Application.module] and [LoginRateLimiter].
 *
 * Each test injects [AppConfig] pointing at a fresh temporary SQLite file through JUnit's
 * [TempDir]; no environment variables are read or mutated.
 */
class HardeningTest {

    @TempDir
    lateinit var tempDir: Path

    private fun testConfig(
        dbPath: Path = tempDir.resolve("projects.db"),
        adminPassword: String = ADMIN_PASSWORD,
        sessionSecret: String = SESSION_SECRET,
    ): AppConfig = AppConfig(
        dbPath = dbPath.toString(),
        adminPassword = adminPassword,
        sessionSecret = sessionSecret,
    )

    @Test
    fun `malformed JSON body to admin login returns 400 invalid request body`() = testApplication {
        application { module(testConfig()) }

        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody("{ this is not valid json")
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        assertEquals("invalid request body", response.errorMessage())
    }

    @Test
    fun `valid JSON missing required password field to admin login returns 400 invalid request body`() = testApplication {
        application { module(testConfig()) }

        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody("{}")
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        assertEquals("invalid request body", response.errorMessage())
    }

    @Test
    fun `empty session secret fails fast at startup without creating a database`() = testApplication {
        val dbPath = tempDir.resolve("projects.db")
        application { module(testConfig(dbPath = dbPath, sessionSecret = "")) }

        val error = assertFailsWith<IllegalArgumentException> { startApplication() }

        assertTrue(
            error.message?.contains("SESSION_SECRET") == true,
            "expected startup failure to mention SESSION_SECRET, got: ${error.message}",
        )
        assertFalse(
            Files.exists(dbPath),
            "database must not be created when SESSION_SECRET is blank: $dbPath",
        )
    }

    @Test
    fun `whitespace only session secret fails fast at startup without creating a database`() = testApplication {
        val dbPath = tempDir.resolve("projects.db")
        application { module(testConfig(dbPath = dbPath, sessionSecret = "   ")) }

        val error = assertFailsWith<IllegalArgumentException> { startApplication() }

        assertTrue(
            error.message?.contains("SESSION_SECRET") == true,
            "expected startup failure to mention SESSION_SECRET, got: ${error.message}",
        )
        assertFalse(
            Files.exists(dbPath),
            "database must not be created when SESSION_SECRET is blank: $dbPath",
        )
    }

    @Test
    fun `LoginRateLimiter evicts the oldest key once maxKeys is exceeded`() {
        val limiter = LoginRateLimiter(maxAttempts = 2, windowMillis = 60_000L, maxKeys = 2)
        val base = 1_000_000L

        limiter.recordFailure("oldest", base)
        limiter.recordFailure("oldest", base + 1)
        limiter.recordFailure("second", base + 2)
        limiter.recordFailure("second", base + 3)

        assertTrue(limiter.isLimited("oldest", base + 4), "oldest key should be limited before eviction")
        assertTrue(limiter.isLimited("second", base + 5), "second key should be limited before eviction")

        // Adding a third key pushes the map past maxKeys; the next prune evicts the least
        // recently failed key ("oldest").
        limiter.recordFailure("newest", base + 6)

        assertFalse(
            limiter.isLimited("newest", base + 7),
            "newest key has only one failure and must not be limited",
        )
        assertFalse(
            limiter.isLimited("oldest", base + 8),
            "evicted key must no longer be limited",
        )
        assertTrue(
            limiter.isLimited("second", base + 9),
            "most recent retained key must stay limited",
        )
    }

    @Test
    fun `LoginRateLimiter keeps only the maxKeys most recently failed keys`() {
        val limiter = LoginRateLimiter(maxAttempts = 2, windowMillis = 60_000L, maxKeys = 3)
        val base = 2_000_000L

        val oldKeys = listOf("old-1", "old-2", "old-3")
        oldKeys.forEachIndexed { index, key ->
            limiter.recordFailure(key, base + index * 2L)
            limiter.recordFailure(key, base + index * 2L + 1)
        }
        oldKeys.forEach { key ->
            assertTrue(limiter.isLimited(key, base + 10), "old key $key should be limited before eviction")
        }

        val newKeys = listOf("new-1", "new-2", "new-3")
        newKeys.forEachIndexed { index, key ->
            limiter.recordFailure(key, base + 20 + index)
        }

        // Trigger pruning after each read so the map settles at maxKeys entries.
        oldKeys.forEach { key ->
            assertFalse(
                limiter.isLimited(key, base + 30),
                "old key $key should have been evicted in favour of newer keys",
            )
        }
        newKeys.forEach { key ->
            assertFalse(
                limiter.isLimited(key, base + 31),
                "new key $key only has one failure and must not be limited",
            )
        }

        // A second failure for a retained key still trips the limiter.
        limiter.recordFailure("new-1", base + 32)
        assertTrue(
            limiter.isLimited("new-1", base + 33),
            "retained key should become limited after reaching maxAttempts",
        )
    }

    @Test
    fun `LoginRateLimiter enforces five failures per sixty second window`() {
        val limiter = LoginRateLimiter()
        val base = 3_000_000L

        repeat(4) { attempt ->
            limiter.recordFailure("client", base + attempt)
            assertFalse(
                limiter.isLimited("client", base + attempt + 1),
                "after ${attempt + 1} failure(s) the client must not be limited",
            )
        }

        limiter.recordFailure("client", base + 4)
        assertTrue(
            limiter.isLimited("client", base + 5),
            "after 5 failures within the window the client must be limited",
        )
        assertTrue(
            limiter.isLimited("client", base + 59_999L),
            "limit must hold just before the 60s window elapses",
        )
        assertFalse(
            limiter.isLimited("client", base + 60_000L),
            "failures at or beyond 60s must be forgotten",
        )
    }

    @Test
    fun `LoginRateLimiter prunes expired entries and forgets old failures`() {
        val limiter = LoginRateLimiter(maxAttempts = 5, windowMillis = 60_000L, maxKeys = 10)
        val base = 4_000_000L

        repeat(3) { attempt ->
            limiter.recordFailure("expiring", base + attempt)
        }
        assertFalse(limiter.isLimited("expiring", base + 3), "3 failures must not be limited")

        // All three failures (base, base+1, base+2) are now outside the 60s window.
        val expiredAt = base + 60_002L
        assertFalse(
            limiter.isLimited("expiring", expiredAt),
            "expired failures must no longer count",
        )

        // Fresh failures after expiry start a new window instead of accumulating with the old ones.
        repeat(4) { attempt ->
            limiter.recordFailure("expiring", expiredAt + attempt)
            assertFalse(
                limiter.isLimited("expiring", expiredAt + attempt + 1),
                "fresh window should not be limited after ${attempt + 1} failure(s)",
            )
        }
        limiter.recordFailure("expiring", expiredAt + 4)
        assertTrue(
            limiter.isLimited("expiring", expiredAt + 5),
            "5 fresh failures must trigger the limit",
        )
    }

    @Test
    fun `LoginRateLimiter reset clears a limited key`() {
        val limiter = LoginRateLimiter(maxAttempts = 5, windowMillis = 60_000L, maxKeys = 10)
        val base = 5_000_000L

        repeat(5) { attempt ->
            limiter.recordFailure("client", base + attempt)
        }
        assertTrue(limiter.isLimited("client", base + 5), "client should be limited after 5 failures")

        limiter.reset("client")

        assertFalse(limiter.isLimited("client", base + 6), "reset must clear the failure history")
    }

    private suspend fun HttpResponse.errorMessage(): String? =
        Json.parseToJsonElement(bodyAsText()).jsonObject["error"]?.jsonPrimitive?.contentOrNull

    private companion object {
        const val ADMIN_PASSWORD = "test-admin-password"
        const val SESSION_SECRET = "test-session-secret"
    }
}
