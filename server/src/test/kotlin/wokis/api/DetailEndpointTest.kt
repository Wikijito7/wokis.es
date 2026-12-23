package wokis.api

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
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

class DetailEndpointTest {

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
            .firstOrNull { it.startsWith("wokis_admin=") }
        assertNotNull(setCookie, "login response should set the wokis_admin cookie")
        return setCookie!!.substringBefore(';')
    }

    private fun sampleInput(
        title: String,
        slug: String,
        image: String = "/img/test.png",
        description: List<DescriptionSegment> = listOf(DescriptionSegment.Text("A sample description.")),
        visible: Boolean = true,
    ) = ProjectInput(
        title = title,
        description = description,
        image = image,
        imageAlt = "test logo",
        languages = listOf(Language("Kotlin", "kotlin")),
        links = listOf(Link("Repository", "https://github.com/example/test")),
        visible = visible,
        featured = false,
        sortOrder = 0,
        slug = slug,
        longDescription = description,
        gallery = emptyList(),
        year = null,
        tags = emptyList(),
        sections = emptyList(),
    )

    private fun Project.toInput(visibleOverride: Boolean = visible) = ProjectInput(
        title = title,
        description = description,
        image = image,
        imageAlt = imageAlt,
        languages = languages,
        links = links,
        visible = visibleOverride,
        featured = featured,
        sortOrder = sortOrder,
        featuredTitle = featuredTitle,
        slug = slug,
        longDescription = longDescription,
        gallery = gallery,
        year = year,
        tags = tags,
        sections = sections,
    )

    @Test
    fun `GET project detail by slug returns full seeded project`() = testApplication {
        application { module(appConfig()) }

        val response = client.get("/projects/project-finance")

        assertEquals(HttpStatusCode.OK, response.status)
        assertEquals(ContentType.Application.Json, response.contentType()?.withoutParameters())

        val project = json.decodeFromString(Project.serializer(), response.bodyAsText())
        assertEquals("project-finance", project.slug)
        assertEquals("Project Finance", project.title)
        assertEquals("/img/projectfinance.png", project.image)
        assertEquals(
            listOf(
                Link("Github repository", "https://github.com/Wikijito7/ProjectFinance-Android"),
                Link("Google Play", "https://play.google.com/store/apps/details?id=es.wokis.projectfinance"),
            ),
            project.links,
        )
        assertTrue(project.description.isNotEmpty(), "seeded description should not be empty")
        assertTrue(project.longDescription.isNotEmpty(), "seeded longDescription should not be empty")
        assertTrue(
            project.longDescription != project.description,
            "seeded longDescription should be distinct from description",
        )
        assertEquals(3, project.longDescription.size, "seeded longDescription should have 3 segments")
        assertTrue(project.gallery.isNotEmpty(), "seeded gallery should not be empty")
        assertTrue(
            project.gallery.all { it.image.startsWith("/img/") },
            "seeded gallery paths should be under /img/: ${project.gallery}",
        )
        assertNotNull(project.year, "seeded year should not be null")
        assertTrue(project.tags.isNotEmpty(), "seeded tags should not be empty")
        assertTrue(project.sections.isNotEmpty(), "seeded sections should not be empty")
        assertEquals(4, project.sections.size, "seeded project-finance should have 4 content blocks")
        assertTrue(project.sections.any { it is ContentBlock.Heading }, "sections should include a Heading")
        assertTrue(project.sections.any { it is ContentBlock.Paragraph }, "sections should include a Paragraph")
        assertTrue(project.sections.any { it is ContentBlock.Image }, "sections should include an Image")
        val sectionImage = project.sections.filterIsInstance<ContentBlock.Image>().first()
        assertTrue(sectionImage.image.startsWith("/img/"), "section image path should be under /img/")
        val sectionParagraph = project.sections.filterIsInstance<ContentBlock.Paragraph>().first()
        assertTrue(sectionParagraph.segments.isNotEmpty(), "paragraph block should decode segments")
        assertTrue(project.visible)
    }

    @Test
    fun `GET project detail for unknown slug returns 404 JSON`() = testApplication {
        application { module(appConfig()) }

        val response = client.get("/projects/unknown-slug")

        assertEquals(HttpStatusCode.NotFound, response.status)
        val error = json.decodeFromString(ErrorResponse.serializer(), response.bodyAsText())
        assertEquals("project not found", error.error)
    }

    @Test
    fun `hiding a project removes it from detail endpoint and public list`() = testApplication {
        application { module(appConfig()) }

        val detailResponse = client.get("/projects/project-alpha")
        assertEquals(HttpStatusCode.OK, detailResponse.status)
        val target = json.decodeFromString(Project.serializer(), detailResponse.bodyAsText())
        assertEquals("project-alpha", target.slug)
        assertTrue(target.visible)

        val cookie = loginCookie()

        val putResponse = client.put("/admin/projects/${target.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), target.toInput(visibleOverride = false)))
        }
        val putBody = putResponse.bodyAsText()
        assertEquals(HttpStatusCode.OK, putResponse.status, "hide update should return 200: $putBody")
        val updated = json.decodeFromString(Project.serializer(), putBody)
        assertFalse(updated.visible)
        assertEquals("project-alpha", updated.slug)

        val hiddenDetail = client.get("/projects/project-alpha")
        assertEquals(HttpStatusCode.NotFound, hiddenDetail.status)
        val error = json.decodeFromString(ErrorResponse.serializer(), hiddenDetail.bodyAsText())
        assertEquals("project not found", error.error)

        val publicResponse = client.get("/projects")
        assertEquals(HttpStatusCode.OK, publicResponse.status)
        val publicBody = publicResponse.bodyAsText()
        val remaining = json.decodeFromString(ListSerializer(Project.serializer()), publicBody)
        assertTrue(remaining.none { it.title == target.title }, "hidden project title must not appear in public list")
        assertTrue(remaining.none { it.id == target.id }, "hidden project id must not appear in public list")
    }

    @Test
    fun `POST admin projects with duplicate slug returns 400`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(
                json.encodeToString(
                    ProjectInput.serializer(),
                    sampleInput(title = "Duplicate Slug", slug = "project-alpha"),
                ),
            )
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.BadRequest, response.status, "duplicate slug create should return 400: $body")
        val error = json.decodeFromString(ErrorResponse.serializer(), body)
        assertEquals("slug already in use", error.error)
    }

    @Test
    fun `PUT admin projects updating slug serves new slug and 404s old slug`() = testApplication {
        application { module(appConfig()) }

        val detailResponse = client.get("/projects/project-alpha")
        assertEquals(HttpStatusCode.OK, detailResponse.status)
        val target = json.decodeFromString(Project.serializer(), detailResponse.bodyAsText())

        val cookie = loginCookie()

        val newSlug = "project-alpha-renamed"
        val updateInput = target.toInput().copy(title = "ProjectAlpha Renamed", slug = newSlug)
        val putResponse = client.put("/admin/projects/${target.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), updateInput))
        }
        val putBody = putResponse.bodyAsText()
        assertEquals(HttpStatusCode.OK, putResponse.status, "slug update should return 200: $putBody")
        val updated = json.decodeFromString(Project.serializer(), putBody)
        assertEquals(newSlug, updated.slug)
        assertEquals("ProjectAlpha Renamed", updated.title)

        val newDetail = client.get("/projects/$newSlug")
        assertEquals(HttpStatusCode.OK, newDetail.status)
        val fetched = json.decodeFromString(Project.serializer(), newDetail.bodyAsText())
        assertEquals(newSlug, fetched.slug)
        assertEquals("ProjectAlpha Renamed", fetched.title)
        assertEquals(target.id, fetched.id)

        val oldDetail = client.get("/projects/project-alpha")
        assertEquals(HttpStatusCode.NotFound, oldDetail.status)
        val error = json.decodeFromString(ErrorResponse.serializer(), oldDetail.bodyAsText())
        assertEquals("project not found", error.error)
    }

    private companion object {
        const val TEST_PASSWORD = "test-admin-password"
        const val TEST_SESSION_SECRET = "test-session-secret"
    }
}
