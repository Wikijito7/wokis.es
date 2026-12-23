package wokis.api

import io.ktor.client.HttpClient
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.server.testing.ApplicationTestBuilder
import io.ktor.server.testing.testApplication
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

/**
 * Tests the `POST /admin/projects/reorder` endpoint in [Application.module].
 *
 * Each test injects [AppConfig] pointing at a fresh temporary SQLite file, so tests never
 * touch process environment variables or production data.
 */
class ReorderTest {

    @field:TempDir
    lateinit var tempDir: Path

    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
        classDiscriminator = "type"
    }

    private fun appConfig() = AppConfig(
        dbPath = tempDir.resolve("projects.db").toString(),
        adminPassword = TEST_PASSWORD,
        sessionSecret = TEST_SESSION_SECRET,
    )

    private suspend fun ApplicationTestBuilder.loginCookie(): String {
        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(LoginRequest.serializer(), LoginRequest(TEST_PASSWORD)))
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "login should succeed: $body")
        val setCookie = response.headers.getAll(HttpHeaders.SetCookie).orEmpty()
            .firstOrNull { it.startsWith("$COOKIE_NAME=") }
        assertNotNull(setCookie, "login response should set the $COOKIE_NAME cookie")
        return setCookie!!.substringBefore(';')
    }

    private suspend fun HttpClient.adminProjects(cookie: String): List<Project> {
        val response = get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "admin listing should return 200: $body")
        return json.decodeFromString(ListSerializer(Project.serializer()), body)
    }

    private suspend fun HttpClient.publicProjects(): List<Project> {
        val response = get("/projects")
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "public listing should return 200: $body")
        return json.decodeFromString(ListSerializer(Project.serializer()), body)
    }

    private suspend fun HttpClient.postReorder(
        cookie: String?,
        order: List<ReorderItem>,
    ): HttpResponse = post("/admin/projects/reorder") {
        if (cookie != null) {
            header(HttpHeaders.Cookie, cookie)
        }
        contentType(ContentType.Application.Json)
        setBody(json.encodeToString(ReorderRequest.serializer(), ReorderRequest(order)))
    }

    private fun reversedOrder(projects: List<Project>): List<ReorderItem> =
        projects.reversed().mapIndexed { index, project ->
            ReorderItem(id = project.id, sortOrder = index + 1)
        }

    private fun statusOf(responseBody: String): String? =
        Json.parseToJsonElement(responseBody).jsonObject["status"]?.jsonPrimitive?.contentOrNull

    private suspend fun ApplicationTestBuilder.assertReorderRejected(order: List<ReorderItem>) {
        val cookie = loginCookie()
        val adminBefore = client.adminProjects(cookie)
        val publicBefore = client.publicProjects()

        val response = client.postReorder(cookie, order)
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.BadRequest, response.status, "invalid reorder should return 400: $body")
        val error = json.decodeFromString(ErrorResponse.serializer(), body)
        assertEquals("invalid reorder payload", error.error)

        assertEquals(
            adminBefore,
            client.adminProjects(cookie),
            "rejected reorder must not change the stored admin order",
        )
        assertEquals(
            publicBefore,
            client.publicProjects(),
            "rejected reorder must not change the public project order",
        )
    }

    @Test
    fun `POST admin projects reorder without authentication returns 401 and leaves order unchanged`() =
        testApplication {
            application { module(appConfig()) }

            val cookie = loginCookie()
            val adminBefore = client.adminProjects(cookie)
            val publicBefore = client.publicProjects()
            val order = reversedOrder(adminBefore)

            val response = client.postReorder(cookie = null, order = order)
            val body = response.bodyAsText()

            assertEquals(HttpStatusCode.Unauthorized, response.status, "unauthenticated reorder must return 401: $body")
            val error = json.decodeFromString(ErrorResponse.serializer(), body)
            assertEquals("unauthorized", error.error)

            assertEquals(
                adminBefore,
                client.adminProjects(cookie),
                "unauthenticated reorder must not change stored order",
            )
            assertEquals(
                publicBefore,
                client.publicProjects(),
                "unauthenticated reorder must not change public order",
            )
        }

    @Test
    fun `POST admin projects reorder with all ids returns 200 and updates admin and public ordering`() =
        testApplication {
            application { module(appConfig()) }

            val cookie = loginCookie()
            val before = client.adminProjects(cookie)
            assertEquals(SeedData.projects.size, before.size, "seed should provide all projects")

            val expectedOrder = before.reversed()
            val payload = expectedOrder.mapIndexed { index, project ->
                ReorderItem(id = project.id, sortOrder = index + 1)
            }

            val response = client.postReorder(cookie, payload)
            val body = response.bodyAsText()

            assertEquals(HttpStatusCode.OK, response.status, "valid reorder should return 200: $body")
            assertEquals("ok", statusOf(body), "store should respond with status ok: $body")

            val adminAfter = client.adminProjects(cookie)
            assertEquals(
                expectedOrder.map { it.id },
                adminAfter.map { it.id },
                "GET /admin/projects should reflect the new id order",
            )
            assertEquals(
                payload.map { it.sortOrder },
                adminAfter.map { it.sortOrder },
                "GET /admin/projects should reflect the new sortOrder values",
            )
            assertEquals(
                expectedOrder.map { it.title },
                adminAfter.map { it.title },
                "GET /admin/projects should reflect the reversed titles",
            )

            val expectedPublic = expectedOrder.zip(payload).filter { (project, _) -> project.visible }
            val publicAfter = client.publicProjects()
            assertEquals(
                expectedPublic.map { it.first.id },
                publicAfter.map { it.id },
                "GET /projects should reflect the new id order",
            )
            assertEquals(
                expectedPublic.map { it.second.sortOrder },
                publicAfter.map { it.sortOrder },
                "GET /projects should reflect the new sortOrder values",
            )
            assertEquals(
                expectedPublic.map { it.first.title },
                publicAfter.map { it.title },
                "GET /projects should reflect the reversed titles",
            )
            assertTrue(publicAfter.none { it.title == "Spanish Card Game" }, "hidden seed must stay out of GET /projects")
        }

    @Test
    fun `POST admin projects reorder with empty order returns 400 and leaves order unchanged`() =
        testApplication {
            application { module(appConfig()) }
            assertReorderRejected(emptyList())
        }

    @Test
    fun `POST admin projects reorder with duplicate ids returns 400 and leaves order unchanged`() =
        testApplication {
            application { module(appConfig()) }

            val cookie = loginCookie()
            val before = client.adminProjects(cookie)
            assertTrue(before.size >= 2, "seed should provide at least two projects to reuse an id")
            val payload = before.dropLast(1).mapIndexed { index, project ->
                ReorderItem(id = project.id, sortOrder = index + 1)
            } + ReorderItem(id = before.first().id, sortOrder = before.size)
            assertEquals(before.size, payload.size, "duplicate payload should keep the expected size")

            assertReorderRejected(payload)
        }

    @Test
    fun `POST admin projects reorder with negative sortOrder returns 400 and leaves order unchanged`() =
        testApplication {
            application { module(appConfig()) }

            val cookie = loginCookie()
            val before = client.adminProjects(cookie)
            val payload = reversedOrder(before).mapIndexed { index, item ->
                if (index == 0) item.copy(sortOrder = -1) else item
            }
            assertTrue(payload.any { it.sortOrder < 0 }, "payload should contain a negative sortOrder")

            assertReorderRejected(payload)
        }

    @Test
    fun `POST admin projects reorder with size mismatch returns 400 and leaves order unchanged`() =
        testApplication {
            application { module(appConfig()) }

            val cookie = loginCookie()
            val before = client.adminProjects(cookie)
            val payload = reversedOrder(before).dropLast(1)
            assertTrue(payload.size != before.size, "mismatched payload should contain fewer items")

            assertReorderRejected(payload)
        }

    @Test
    fun `POST admin projects reorder with unknown id returns 404 and leaves order unchanged`() =
        testApplication {
            application { module(appConfig()) }

            val cookie = loginCookie()
            val adminBefore = client.adminProjects(cookie)
            val publicBefore = client.publicProjects()
            val existingIds = adminBefore.map { it.id }.toSet()
            val unknownId = generateSequence(999_999) { it + 1 }.first { it !in existingIds }

            // Same total size and unique ids as the valid payload, only one id is unknown.
            val payload = reversedOrder(adminBefore).mapIndexed { index, item ->
                if (index == 0) item.copy(id = unknownId) else item
            }
            assertEquals(adminBefore.size, payload.size)
            assertEquals(payload.size, payload.map { it.id }.toSet().size)
            assertEquals(
                listOf(unknownId),
                payload.map { it.id }.filter { it !in existingIds },
                "payload should diverge from the stored ids by exactly one unknown id",
            )

            val response = client.postReorder(cookie, payload)
            val body = response.bodyAsText()

            assertEquals(HttpStatusCode.NotFound, response.status, "unknown id reorder should return 404: $body")
            val error = json.decodeFromString(ErrorResponse.serializer(), body)
            assertEquals("project not found", error.error)

            assertEquals(
                adminBefore,
                client.adminProjects(cookie),
                "unknown id reorder must not partially apply any sortOrder changes",
            )
            assertEquals(
                publicBefore,
                client.publicProjects(),
                "unknown id reorder must not change the public project order",
            )
        }

    @Test
    fun `POST admin projects reorder payload applied twice is idempotent`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val before = client.adminProjects(cookie)
        val expectedOrder = before.reversed()
        val payload = expectedOrder.mapIndexed { index, project ->
            ReorderItem(id = project.id, sortOrder = index + 1)
        }

        val first = client.postReorder(cookie, payload)
        val firstBody = first.bodyAsText()
        assertEquals(HttpStatusCode.OK, first.status, "first reorder should return 200: $firstBody")
        assertEquals("ok", statusOf(firstBody))

        val afterFirst = client.adminProjects(cookie)
        assertEquals(
            payload.map { it.id to it.sortOrder },
            afterFirst.map { it.id to it.sortOrder },
            "first reorder should persist the requested order",
        )

        val second = client.postReorder(cookie, payload)
        val secondBody = second.bodyAsText()
        assertEquals(HttpStatusCode.OK, second.status, "second reorder should return 200: $secondBody")
        assertEquals("ok", statusOf(secondBody))

        val afterSecond = client.adminProjects(cookie)
        assertEquals(
            afterFirst,
            afterSecond,
            "re-applying the same reorder payload must leave every project unchanged",
        )

        val visibleIds = before.filter { it.visible }.map { it.id }.toSet()
        val expectedPublic = payload.filter { it.id in visibleIds }.map { it.id to it.sortOrder }
        val publicAfter = client.publicProjects()
        assertEquals(
            expectedPublic,
            publicAfter.map { it.id to it.sortOrder },
            "public order must match the requested order after repeated calls",
        )
    }

    private companion object {
        const val TEST_PASSWORD = "test-admin-password"
        const val TEST_SESSION_SECRET = "test-session-secret"
        const val COOKIE_NAME = "wokis_admin"
    }
}
