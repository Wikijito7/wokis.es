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
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val ADMIN_PASSWORD = "test-admin-password"
private const val SESSION_SECRET = "test-session-secret"

private val contentJson = Json {
    encodeDefaults = true
    ignoreUnknownKeys = true
    classDiscriminator = "type"
}

class ContentBlocksTest {
    @field:TempDir
    lateinit var tempDir: Path

    private fun appConfig() = AppConfig(
        dbPath = tempDir.resolve("projects.db").toString(),
        adminPassword = ADMIN_PASSWORD,
        sessionSecret = SESSION_SECRET,
        uploadsDir = tempDir.resolve("uploads").toString(),
    )

    private fun baseInput(
        slug: String = "content-blocks-project",
        sections: List<ContentBlock> = sampleSections(),
    ) = ProjectInput(
        title = "Content Blocks Project",
        slug = slug,
        description = listOf(DescriptionSegment.Text("A project with rich content blocks.")),
        image = "/img/test.png",
        imageAlt = "test logo",
        languages = listOf(Language("Kotlin", "kotlin")),
        links = listOf(Link("Repository", "https://github.com/example/content-blocks")),
        visible = true,
        featured = false,
        sortOrder = 99,
        longDescription = listOf(DescriptionSegment.Text("A longer description for the project.")),
        gallery = listOf(GalleryImage("/img/test.png", "test logo")),
        year = 2024,
        tags = listOf("kotlin", "content"),
        sections = sections,
    )

    private fun sampleSections() = listOf<ContentBlock>(
        ContentBlock.Heading("Overview"),
        ContentBlock.Paragraph(
            listOf(
                DescriptionSegment.Text("A paragraph with a "),
                DescriptionSegment.Link("link", "https://example.com/docs"),
                DescriptionSegment.Text(" inside."),
            ),
        ),
        ContentBlock.Image("/img/test.png", "test logo", "A test image"),
    )

    private suspend fun ApplicationTestBuilder.loginCookie(): String {
        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(LoginRequest(ADMIN_PASSWORD)))
        }
        assertEquals(HttpStatusCode.OK, response.status)
        val setCookie = response.headers.getAll(HttpHeaders.SetCookie)
            ?.firstOrNull { it.startsWith("wokis_admin=") }
        assertNotNull(setCookie)
        return setCookie!!.substringBefore(';')
    }

    @Test
    fun `GET project detail by slug returns full project with sections and metadata`() = testApplication {
        application { module(appConfig()) }

        val response = client.get("/projects/project-finance")

        assertEquals(HttpStatusCode.OK, response.status)
        val project = contentJson.decodeFromString<Project>(response.bodyAsText())

        assertEquals("project-finance", project.slug)
        assertTrue(project.sections.isNotEmpty(), "seeded project should have content blocks")
        assertEquals(4, project.sections.size)

        assertTrue(project.sections.first() is ContentBlock.Heading, "first block should be a heading")
        assertTrue(project.sections.any { it is ContentBlock.Paragraph }, "sections should include a paragraph")
        assertTrue(project.sections.any { it is ContentBlock.Image }, "sections should include an image")

        val heading = project.sections.first() as ContentBlock.Heading
        assertTrue(heading.text.isNotBlank())

        val paragraph = project.sections.filterIsInstance<ContentBlock.Paragraph>().first()
        assertTrue(paragraph.segments.isNotEmpty())
        assertTrue(paragraph.segments.any { it is DescriptionSegment.Text })

        val image = project.sections.filterIsInstance<ContentBlock.Image>().first()
        assertTrue(SAFE_IMAGE_PATH.matches(image.image), "section image path should be safe")

        assertNotEquals(project.description, project.longDescription, "longDescription should differ from description")
        assertTrue(project.gallery.isNotEmpty(), "gallery should not be empty")
        assertNotNull(project.year, "year should be populated")
        assertTrue(project.tags.isNotEmpty(), "tags should not be empty")
    }

    @Test
    fun `seeded detail sections decode heading paragraph image and quote variants`() = testApplication {
        application { module(appConfig()) }

        val response = client.get("/projects/ecibot")
        assertEquals(HttpStatusCode.OK, response.status)
        val project = contentJson.decodeFromString<Project>(response.bodyAsText())

        assertEquals(4, project.sections.size)
        assertTrue(project.sections.any { it is ContentBlock.Heading })
        assertTrue(project.sections.any { it is ContentBlock.Paragraph })
        assertTrue(project.sections.any { it is ContentBlock.Image })
        assertTrue(project.sections.any { it is ContentBlock.Quote })
    }

    @Test
    fun `admin projects listing includes sections for all twenty-three seeded projects`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val response = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }

        assertEquals(HttpStatusCode.OK, response.status)
        val projects = contentJson.decodeFromString<List<Project>>(response.bodyAsText())

        assertEquals(23, projects.size)
        assertTrue(projects.all { it.sections.isNotEmpty() }, "every seeded project should have sections")
        projects.forEach { project ->
            assertTrue(
                project.sections.first() is ContentBlock.Heading,
                "project '${project.title}' should start with a heading block",
            )
            assertEquals(4, project.sections.size, "project '${project.title}' should seed 4 blocks")
        }
    }

    @Test
    fun `POST admin project with valid sections returns 201 and round-trips blocks`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val sections = sampleSections()
        val input = baseInput(sections = sections)

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(input))
        }

        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.Created, response.status, "create should return 201: $body")

        val created = contentJson.decodeFromString<Project>(body)
        assertEquals(sections, created.sections, "returned sections should match the submitted blocks")

        assertTrue(body.contains("\"type\":\"heading\""), "serialized JSON should carry heading discriminator")
        assertTrue(body.contains("\"type\":\"paragraph\""), "serialized JSON should carry paragraph discriminator")
        assertTrue(body.contains("\"type\":\"image\""), "serialized JSON should carry image discriminator")

        val paragraph = created.sections.filterIsInstance<ContentBlock.Paragraph>().single()
        assertTrue(paragraph.segments.any { it is DescriptionSegment.Link })
        assertTrue(paragraph.segments.any { it is DescriptionSegment.Text })

        val fetched = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.OK, fetched.status)
        val all = contentJson.decodeFromString<List<Project>>(fetched.bodyAsText())
        val stored = all.single { it.id == created.id }
        assertEquals(sections, stored.sections, "stored sections should survive a read-back")
    }

    @Test
    fun `POST admin project rejects blank heading text`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val input = baseInput(
            sections = listOf(ContentBlock.Heading("   ")),
        )

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(input))
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        val error = contentJson.decodeFromString<ErrorResponse>(response.bodyAsText())
        assertTrue(error.error.contains("heading", ignoreCase = true))
    }

    @Test
    fun `POST admin project rejects paragraph with blank text segment`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val input = baseInput(
            sections = listOf(
                ContentBlock.Paragraph(listOf(DescriptionSegment.Text(" "))),
            ),
        )

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(input))
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        val error = contentJson.decodeFromString<ErrorResponse>(response.bodyAsText())
        assertTrue(error.error.contains("blank", ignoreCase = true))
    }

    @Test
    fun `POST admin project rejects paragraph with disallowed href`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val input = baseInput(
            sections = listOf(
                ContentBlock.Paragraph(
                    listOf(DescriptionSegment.Link("bad", "javascript:alert(1)")),
                ),
            ),
        )

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(input))
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        val error = contentJson.decodeFromString<ErrorResponse>(response.bodyAsText())
        assertTrue(error.error.contains("href", ignoreCase = true))
    }

    @Test
    fun `POST admin project rejects section image with unsafe paths`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val unsafePaths = listOf(
            "https://evil/x.png",
            "/img/../secret.png",
            "javascript:alert(1)",
            "/api/uploads/../../etc/passwd.png",
        )

        unsafePaths.forEach { path ->
            val input = baseInput(
                slug = "unsafe-${path.hashCode()}",
                sections = listOf(ContentBlock.Image(path, "alt")),
            )

            val response = client.post("/admin/projects") {
                header(HttpHeaders.Cookie, cookie)
                contentType(ContentType.Application.Json)
                setBody(contentJson.encodeToString(input))
            }

            assertEquals(HttpStatusCode.BadRequest, response.status, "unsafe image path should be rejected: $path")
            val error = contentJson.decodeFromString<ErrorResponse>(response.bodyAsText())
            assertTrue(error.error.contains("safe image path", ignoreCase = true))
        }
    }

    @Test
    fun `POST admin project rejects more than fifty content blocks`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val blocks = (1..MAX_CONTENT_BLOCKS + 1).map { ContentBlock.Heading("Heading $it") }
        val input = baseInput(
            slug = "too-many-blocks",
            sections = blocks,
        )

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(input))
        }

        assertEquals(HttpStatusCode.BadRequest, response.status)
        val error = contentJson.decodeFromString<ErrorResponse>(response.bodyAsText())
        assertTrue(error.error.contains("at most", ignoreCase = true))
    }

    @Test
    fun `POST admin project accepts exactly fifty content blocks`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()
        val blocks = (1..MAX_CONTENT_BLOCKS).map { ContentBlock.Heading("Heading $it") }
        val input = baseInput(
            slug = "fifty-blocks",
            sections = blocks,
        )

        val response = client.post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(input))
        }

        assertEquals(HttpStatusCode.Created, response.status, response.bodyAsText())
        val created = contentJson.decodeFromString<Project>(response.bodyAsText())
        assertEquals(MAX_CONTENT_BLOCKS, created.sections.size)
    }

    @Test
    fun `full-object PUT toggling visibility preserves sections`() = testApplication {
        application { module(appConfig()) }

        val detailResponse = client.get("/projects/project-finance")
        assertEquals(HttpStatusCode.OK, detailResponse.status)
        val original = contentJson.decodeFromString<Project>(detailResponse.bodyAsText())
        assertTrue(original.sections.isNotEmpty())

        val cookie = loginCookie()

        val putResponse = client.put("/admin/projects/${original.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(original.toFullInput(isVisible = false)))
        }

        val body = putResponse.bodyAsText()
        assertEquals(HttpStatusCode.OK, putResponse.status, "update should return 200: $body")
        val updated = contentJson.decodeFromString<Project>(body)
        assertEquals(original.id, updated.id)
        assertFalse(updated.visible)
        assertEquals(original.sections, updated.sections, "PUT must not wipe sections")
        assertEquals(original.longDescription, updated.longDescription)
        assertEquals(original.gallery, updated.gallery)
        assertEquals(original.year, updated.year)
        assertEquals(original.tags, updated.tags)
        assertEquals(original.slug, updated.slug)

        // The hidden project disappears from the public detail endpoint...
        val hiddenDetail = client.get("/projects/project-finance")
        assertEquals(HttpStatusCode.NotFound, hiddenDetail.status)

        // ...but the admin listing still carries the sections intact.
        val adminResponse = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.OK, adminResponse.status)
        val adminProjects = contentJson.decodeFromString<List<Project>>(adminResponse.bodyAsText())
        val stored = adminProjects.single { it.id == original.id }
        assertFalse(stored.visible)
        assertEquals(original.sections, stored.sections, "sections should survive visibility toggle")

        // Restoring visibility with the full object keeps the sections again.
        val restoreResponse = client.put("/admin/projects/${original.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(contentJson.encodeToString(original.toFullInput(isVisible = true)))
        }
        assertEquals(HttpStatusCode.OK, restoreResponse.status)
        val restored = contentJson.decodeFromString<Project>(restoreResponse.bodyAsText())
        assertTrue(restored.visible)
        assertEquals(original.sections, restored.sections)
    }

    // --- Direct validateProject unit tests ------------------------------------

    private val validInput = ProjectInput(
        title = "Validation Project",
        slug = "validation-project",
        description = listOf(DescriptionSegment.Text("Description.")),
        image = "/img/test.png",
        sections = emptyList(),
    )

    @Test
    fun `validateProject accepts quote and image blocks with default fields`() {
        val input = validInput.copy(
            sections = listOf(
                ContentBlock.Quote("A wise quote.", "Someone"),
                ContentBlock.Quote("A quote with default attribution."),
                ContentBlock.Image("/img/test.png"),
            ),
        )

        validateProject(input)
    }

    @Test
    fun `validateProject rejects blank quote text`() {
        val input = validInput.copy(sections = listOf(ContentBlock.Quote("   ")))
        val error = assertThrows(ValidationException::class.java) { validateProject(input) }
        assertTrue(error.message!!.contains("quote"))
    }

    @Test
    fun `validateProject rejects paragraph with no segments`() {
        val input = validInput.copy(sections = listOf(ContentBlock.Paragraph(emptyList())))
        val error = assertThrows(ValidationException::class.java) { validateProject(input) }
        assertTrue(error.message!!.contains("paragraph"))
    }

    @Test
    fun `validateProject rejects heading text longer than the block limit`() {
        val input = validInput.copy(sections = listOf(ContentBlock.Heading("a".repeat(MAX_BLOCK_TEXT + 1))))
        val error = assertThrows(ValidationException::class.java) { validateProject(input) }
        assertTrue(error.message!!.contains("at most"))
    }

    @Test
    fun `validateProject rejects caption longer than the block limit`() {
        val input = validInput.copy(
            sections = listOf(ContentBlock.Image("/img/test.png", "alt", "c".repeat(MAX_BLOCK_TEXT + 1))),
        )
        val error = assertThrows(ValidationException::class.java) { validateProject(input) }
        assertTrue(error.message!!.contains("caption"))
    }

    @Test
    fun `validateProject does not mutate or reject empty sections`() {
        val input = validInput.copy(sections = emptyList())
        validateProject(input)
        assertTrue(input.sections.isEmpty())
    }

    private fun Project.toFullInput(isVisible: Boolean) = ProjectInput(
        title = title,
        description = description,
        image = image,
        imageAlt = imageAlt,
        languages = languages,
        links = links,
        visible = isVisible,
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
}
