package wokis.api

import io.ktor.client.HttpClient
import io.ktor.client.request.delete
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.put
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.server.testing.ApplicationTestBuilder
import io.ktor.server.testing.testApplication
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.nio.file.Files

class CrudTest {

    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
        classDiscriminator = "type"
    }

    private fun withTestApp(block: suspend ApplicationTestBuilder.() -> Unit) {
        val tempDir = Files.createTempDirectory("wokis-crud-test")
        val config = AppConfig(
            dbPath = tempDir.resolve("projects.db").toString(),
            adminPassword = TEST_PASSWORD,
            sessionSecret = TEST_SESSION_SECRET,
        )
        try {
            testApplication {
                application {
                    module(config)
                }
                block()
            }
        } finally {
            tempDir.toFile().deleteRecursively()
        }
    }

    private suspend fun HttpClient.login(): String {
        val response = post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(LoginRequest.serializer(), LoginRequest(TEST_PASSWORD)))
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "login should succeed: $body")
        val cookie = response.headers.getAll(HttpHeaders.SetCookie).orEmpty()
            .map { it.substringBefore(';') }
            .filter { it.isNotBlank() }
            .joinToString("; ")
        assertTrue(cookie.isNotBlank(), "login response should set a session cookie")
        return cookie
    }

    private fun sampleInput(
        title: String = "Test Project",
        slug: String = "test-project",
        description: List<DescriptionSegment> = listOf(
            DescriptionSegment.Text("A sample description."),
            DescriptionSegment.Link("Source", "https://example.com/source"),
            DescriptionSegment.Text(" end."),
        ),
        image: String = "/img/test.png",
        imageAlt: String = "test logo",
        languages: List<Language> = listOf(Language("Kotlin", "kotlin")),
        links: List<Link> = listOf(Link("Repository", "https://github.com/example/test")),
        visible: Boolean = true,
        featured: Boolean = false,
        sortOrder: Int = 0,
    ) = ProjectInput(
        title = title,
        slug = slug,
        description = description,
        image = image,
        imageAlt = imageAlt,
        languages = languages,
        links = links,
        visible = visible,
        featured = featured,
        sortOrder = sortOrder,
    )

    private suspend fun HttpClient.createProject(input: ProjectInput, cookie: String): Project {
        val response = post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), input))
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.Created, response.status, "create should return 201: $body")
        return json.decodeFromString(Project.serializer(), body)
    }

    private suspend fun HttpClient.listAllProjects(cookie: String): List<Project> {
        val response = get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "list should return 200: $body")
        return json.decodeFromString(ListSerializer(Project.serializer()), body)
    }

    @Test
    fun `GET admin projects returns all projects including hidden`() = withTestApp {
        val client = createClient { }
        val cookie = client.login()

        val hiddenInput = sampleInput(title = "Hidden Project", visible = false)
        val hidden = client.createProject(hiddenInput, cookie)
        assertFalse(hidden.visible)

        val all = client.listAllProjects(cookie)
        assertEquals(
            SeedData.projects.size + 1,
            all.size,
            "admin listing should include every seeded project plus the hidden one",
        )
        val storedHidden = all.firstOrNull { it.id == hidden.id }
        assertNotNull(storedHidden, "admin listing should include the hidden project id=${hidden.id}")
        assertFalse(storedHidden!!.visible)
        assertEquals("Hidden Project", storedHidden.title)
    }

    @Test
    fun `POST admin projects creates project and returns it with an id`() = withTestApp {
        val client = createClient { }
        val cookie = client.login()

        val input = sampleInput(title = "New Project", imageAlt = "new logo")
        val created = client.createProject(input, cookie)

        assertTrue(created.id > 0, "created project should have a positive id")
        assertEquals(input.title, created.title)
        assertEquals(input.description, created.description)
        assertEquals(input.image, created.image)
        assertEquals(input.imageAlt, created.imageAlt)
        assertEquals(input.languages, created.languages)
        assertEquals(input.links, created.links)
        assertEquals(input.visible, created.visible)
        assertEquals(input.featured, created.featured)
        assertEquals(input.sortOrder, created.sortOrder)
        assertEquals(input.slug, created.slug)

        val all = client.listAllProjects(cookie)
        val found = all.firstOrNull { it.id == created.id }
        assertNotNull(found, "created project should be retrievable via GET /admin/projects")
        assertEquals(created, found)
    }

    @Test
    fun `PUT admin projects updates fields and subsequent GET reflects changes`() = withTestApp {
        val client = createClient { }
        val cookie = client.login()

        val created = client.createProject(
            sampleInput(title = "Original Title", visible = true, featured = false, sortOrder = 1),
            cookie,
        )

        val update = sampleInput(
            title = "Updated Title",
            image = created.image,
            imageAlt = created.imageAlt,
            description = created.description,
            languages = created.languages,
            links = created.links,
            visible = false,
            featured = true,
            sortOrder = 42,
        )
        val response = client.put("/admin/projects/${created.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), update))
        }
        val responseBody = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "update should return 200: $responseBody")
        val updated = json.decodeFromString(Project.serializer(), responseBody)
        assertEquals(created.id, updated.id)
        assertEquals("Updated Title", updated.title)
        assertFalse(updated.visible)
        assertTrue(updated.featured)
        assertEquals(42, updated.sortOrder)
        assertEquals(update.slug, updated.slug)

        val all = client.listAllProjects(cookie)
        val fetched = all.firstOrNull { it.id == created.id }
        assertNotNull(fetched, "updated project should still be listed by admin GET")
        assertEquals(updated, fetched)
    }

    @Test
    fun `DELETE admin projects returns 204 and removes project`() = withTestApp {
        val client = createClient { }
        val cookie = client.login()

        val created = client.createProject(sampleInput(title = "To Delete"), cookie)

        val response = client.delete("/admin/projects/${created.id}") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.NoContent, response.status)
        assertTrue(response.bodyAsText().isEmpty(), "204 response should have an empty body")

        val all = client.listAllProjects(cookie)
        assertTrue(
            all.none { it.id == created.id },
            "deleted project id=${created.id} should no longer be returned",
        )
    }

    @Test
    fun `PUT admin projects with unknown id returns 404`() = withTestApp {
        val client = createClient { }
        val cookie = client.login()

        val response = client.put("/admin/projects/999999") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), sampleInput()))
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.NotFound, response.status, "unknown id update should return 404: $body")
        val error = json.decodeFromString(ErrorResponse.serializer(), body)
        assertEquals("project not found", error.error)
    }

    @Test
    fun `DELETE admin projects with unknown id returns 404`() = withTestApp {
        val client = createClient { }
        val cookie = client.login()

        val response = client.delete("/admin/projects/999999") {
            header(HttpHeaders.Cookie, cookie)
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.NotFound, response.status, "unknown id delete should return 404: $body")
        val error = json.decodeFromString(ErrorResponse.serializer(), body)
        assertEquals("project not found", error.error)
    }

    private companion object {
        const val TEST_PASSWORD = "test-admin-password"
        const val TEST_SESSION_SECRET = "test-session-secret"
    }
}
