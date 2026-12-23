package wokis.api

import io.ktor.client.HttpClient
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.put
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.server.testing.ApplicationTestBuilder
import io.ktor.server.testing.testApplication
import kotlinx.serialization.json.Json
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

class ValidationTest {
    @TempDir
    lateinit var tempDir: Path

    private val json = Json { ignoreUnknownKeys = true }

    private val adminPassword = "test-admin-password"
    private val sessionSecret = "test-session-secret"

    private val validDescription = """
        [
          {"type":"text","text":"A valid description"},
          {"type":"link","label":"Docs","href":"https://example.com/docs"},
          {"type":"link","label":"Email","href":"mailto:dev@example.com"}
        ]
    """.trimIndent()

    private val validLanguages = """
        [
          {"label":"Java","className":"java"},
          {"label":"Python","className":"python"},
          {"label":"Kotlin","className":"kotlin"},
          {"label":"Javascript","className":"javascript"},
          {"label":"SASS","className":"sass"}
        ]
    """.trimIndent()

    private val validLinks = """
        [
          {"label":"Repository","href":"https://example.com/repo"},
          {"label":"Contact","href":"mailto:owner@example.com"}
        ]
    """.trimIndent()

    private fun validBody(
        title: String = "Valid Project",
        image: String = "/img/valid.png",
        description: String = validDescription,
        languages: String = validLanguages,
        links: String = validLinks,
        slug: String = "valid-project",
        longDescription: String = "[]",
        gallery: String = "[]",
        year: String = "null",
        tags: String = "[]",
    ): String = """
        {
          "title": "$title",
          "slug": "$slug",
          "description": $description,
          "longDescription": $longDescription,
          "gallery": $gallery,
          "year": $year,
          "tags": $tags,
          "image": "$image",
          "imageAlt": "alt text",
          "languages": $languages,
          "links": $links,
          "visible": true,
          "featured": false,
          "sortOrder": 0
        }
    """.trimIndent()

    private fun invalidPayloads(): List<Pair<String, String>> = listOf(
        "blank title" to validBody(title = "   "),
        "empty title" to validBody(title = ""),
        "blank image" to validBody(image = " \t "),
        "empty image" to validBody(image = ""),
        "empty description" to validBody(description = "[]"),
        "blank description text" to validBody(
            description = """[{"type":"text","text":"   "}]""",
        ),
        "empty description text" to validBody(
            description = """[{"type":"text","text":""}]""",
        ),
        "blank description link label" to validBody(
            description = """[{"type":"link","label":"   ","href":"https://example.com/"}]""",
        ),
        "invalid language className uppercase" to validBody(
            languages = """[{"label":"Java","className":"Java"}]""",
        ),
        "invalid language className with space" to validBody(
            languages = """[{"label":"Some","className":"with space"}]""",
        ),
        "invalid language className with slash" to validBody(
            languages = """[{"label":"Some","className":"bad/slash"}]""",
        ),
        "empty language className" to validBody(
            languages = """[{"label":"Some","className":""}]""",
        ),
        "blank language label" to validBody(
            languages = """[{"label":"   ","className":"kotlin"}]""",
        ),
        "language color named" to validBody(
            languages = """[{"label":"Kotlin","className":"kotlin","color":"red"}]""",
        ),
        "language color short hex" to validBody(
            languages = """[{"label":"Kotlin","className":"kotlin","color":"#fff"}]""",
        ),
        "language color non-hex digits" to validBody(
            languages = """[{"label":"Kotlin","className":"kotlin","color":"#GGGGGG"}]""",
        ),
        "language color missing hash" to validBody(
            languages = """[{"label":"Kotlin","className":"kotlin","color":"A97BFF"}]""",
        ),
        "disallowed link href" to validBody(
            links = """[{"label":"Evil","href":"javascript:alert(1)"}]""",
        ),
        "blank link label" to validBody(
            links = """[{"label":"   ","href":"https://example.com/"}]""",
        ),
        "disallowed description link href" to validBody(
            description = """[{"type":"link","label":"Evil","href":"javascript:alert(1)"}]""",
        ),
        "blank slug" to validBody(slug = "   "),
        "empty slug" to validBody(slug = ""),
        "slug with spaces" to validBody(slug = "valid project"),
        "slug with uppercase" to validBody(slug = "Valid-Project"),
        "slug with invalid characters" to validBody(slug = "valid_project!"),
        "unsafe image external url" to validBody(image = "https://evil.example.com/x.png"),
        "unsafe image javascript scheme" to validBody(image = "javascript:alert(1)"),
        "unsafe image traversal" to validBody(image = "/img/../secret.png"),
        "unsafe image bad upload uuid" to validBody(image = "/api/uploads/not-a-uuid.png"),
        "blank longDescription text" to validBody(
            longDescription = """[{"type":"text","text":"   "}]""",
        ),
        "disallowed longDescription link href" to validBody(
            longDescription = """[{"type":"link","label":"Evil","href":"javascript:alert(1)"}]""",
        ),
        "unsafe gallery image" to validBody(
            gallery = """[{"image":"javascript:alert(1)","alt":"Evil"}]""",
        ),
        "year below range" to validBody(year = "1899"),
        "year above range" to validBody(year = "2101"),
        "blank tag" to validBody(tags = """["   "]"""),
        "duplicate tags" to validBody(tags = """["kotlin","kotlin"]"""),
    )

    private fun runApiTest(block: suspend ApplicationTestBuilder.(HttpClient, String) -> Unit) {
        val dbPath = tempDir.resolve("projects.db").toString()
        testApplication {
            application {
                module(
                    AppConfig(
                        dbPath = dbPath,
                        adminPassword = adminPassword,
                        sessionSecret = sessionSecret,
                    ),
                )
            }
            val sessionCookie = login(client)
            block(client, sessionCookie)
        }
    }

    private suspend fun login(client: HttpClient): String {
        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody("""{"password":"$adminPassword"}""")
        }
        if (response.status != HttpStatusCode.OK) {
            throw AssertionError("login failed with ${response.status}: ${response.bodyAsText()}")
        }
        val setCookie = response.headers[HttpHeaders.SetCookie]
            ?: throw AssertionError("login response did not include a Set-Cookie header")
        return setCookie.substringBefore(';')
    }

    private suspend fun HttpClient.postProject(body: String, cookie: String): HttpResponse =
        post("/admin/projects") {
            contentType(ContentType.Application.Json)
            header(HttpHeaders.Cookie, cookie)
            setBody(body)
        }

    private suspend fun HttpClient.putProject(id: Int, body: String, cookie: String): HttpResponse =
        put("/admin/projects/$id") {
            contentType(ContentType.Application.Json)
            header(HttpHeaders.Cookie, cookie)
            setBody(body)
        }

    private suspend fun HttpResponse.assertBadRequestJson(context: String = "") {
        val body = bodyAsText()
        val label = if (context.isEmpty()) "" else " ($context)"
        if (status != HttpStatusCode.BadRequest) {
            throw AssertionError("expected 400$label but got $status: $body")
        }
        val contentType = headers[HttpHeaders.ContentType].orEmpty()
        assertEquals(
            "application/json",
            contentType.substringBefore(';').trim(),
            "expected JSON content type$label",
        )
        val error = json.decodeFromString(ErrorResponse.serializer(), body).error
        assertTrue(error.isNotBlank(), "expected a non-blank error message$label, body=$body")
    }

    @Test
    fun `POST admin projects accepts valid payload with https and mailto links`() = runApiTest { client, cookie ->
        val response = client.postProject(validBody(title = "Valid Project"), cookie)
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.Created, response.status, "expected 201 but got ${response.status}: $body")
        assertEquals(
            "application/json",
            response.headers[HttpHeaders.ContentType].orEmpty().substringBefore(';').trim(),
            "expected JSON content type",
        )

        val project = json.decodeFromString(Project.serializer(), body)
        assertEquals("Valid Project", project.title)
        assertEquals("valid-project", project.slug)
        assertEquals("/img/valid.png", project.image)
        assertEquals(
            setOf("java", "python", "kotlin", "javascript", "sass"),
            project.languages.map { it.className }.toSet(),
        )
        assertTrue(project.links.any { it.href == "https://example.com/repo" }, "https link should be preserved")
        assertTrue(project.links.any { it.href == "mailto:owner@example.com" }, "mailto link should be preserved")
        val descriptionLinks = project.description.filterIsInstance<DescriptionSegment.Link>()
        assertTrue(descriptionLinks.any { it.href == "https://example.com/docs" }, "https description link should be preserved")
        assertTrue(descriptionLinks.any { it.href == "mailto:dev@example.com" }, "mailto description link should be preserved")
    }

    @Test
    fun `POST admin projects rejects blank title with 400 JSON`() = runApiTest { client, cookie ->
        client.postProject(validBody(title = "   "), cookie).assertBadRequestJson("blank title")
    }

    @Test
    fun `POST admin projects rejects empty title with 400 JSON`() = runApiTest { client, cookie ->
        client.postProject(validBody(title = ""), cookie).assertBadRequestJson("empty title")
    }

    @Test
    fun `POST admin projects rejects blank image with 400 JSON`() = runApiTest { client, cookie ->
        client.postProject(validBody(image = " \t "), cookie).assertBadRequestJson("blank image")
    }

    @Test
    fun `POST admin projects rejects empty image with 400 JSON`() = runApiTest { client, cookie ->
        client.postProject(validBody(image = ""), cookie).assertBadRequestJson("empty image")
    }

    @Test
    fun `POST admin projects rejects empty description list with 400 JSON`() = runApiTest { client, cookie ->
        client.postProject(validBody(description = "[]"), cookie).assertBadRequestJson("empty description")
    }

    @Test
    fun `POST admin projects rejects blank description text segment with 400 JSON`() = runApiTest { client, cookie ->
        val body = validBody(description = """[{"type":"text","text":"   "}]""")
        client.postProject(body, cookie).assertBadRequestJson("blank description text")
    }

    @Test
    fun `POST admin projects rejects blank description link label with 400 JSON`() = runApiTest { client, cookie ->
        val body = validBody(
            description = """[{"type":"link","label":"   ","href":"https://example.com/"}]""",
        )
        client.postProject(body, cookie).assertBadRequestJson("blank description link label")
    }

    @Test
    fun `POST admin projects accepts arbitrary valid language classNames with 201`() = runApiTest { client, cookie ->
        val accepted = listOf("ruby", "typescript", "go-lang", "c-sharp")
        accepted.forEachIndexed { index, className ->
            val body = validBody(
                slug = "lang-accept-$index",
                languages = """[{"label":"Some","className":"$className"}]""",
            )
            val response = client.postProject(body, cookie)
            val responseBody = response.bodyAsText()
            assertEquals(
                HttpStatusCode.Created,
                response.status,
                "expected 201 for className='$className' but got ${response.status}: $responseBody",
            )
            val project = json.decodeFromString(Project.serializer(), responseBody)
            assertEquals(listOf(className), project.languages.map { it.className })
        }
    }

    @Test
    fun `POST admin projects rejects invalid language classNames with 400 JSON`() = runApiTest { client, cookie ->
        val invalid = listOf("Java", "with space", "bad/slash", "", "c++")
        for (className in invalid) {
            val body = validBody(languages = """[{"label":"Some","className":"$className"}]""")
            client.postProject(body, cookie).assertBadRequestJson("className='$className'")
        }
    }

    @Test
    fun `POST admin projects accepts valid language color with 201`() = runApiTest { client, cookie ->
        val body = validBody(
            languages = """[{"label":"Kotlin","className":"kotlin","color":"#A97BFF"}]""",
        )
        val response = client.postProject(body, cookie)
        val responseBody = response.bodyAsText()
        assertEquals(HttpStatusCode.Created, response.status, "expected 201 but got ${response.status}: $responseBody")
        val project = json.decodeFromString(Project.serializer(), responseBody)
        assertEquals("#A97BFF", project.languages.single().color)
    }

    @Test
    fun `POST admin projects rejects invalid language colors with 400 JSON`() = runApiTest { client, cookie ->
        val invalid = listOf("red", "#fff", "#GGGGGG", "A97BFF")
        for (color in invalid) {
            val body = validBody(
                languages = """[{"label":"Kotlin","className":"kotlin","color":"$color"}]""",
            )
            client.postProject(body, cookie).assertBadRequestJson("color='$color'")
        }
    }

    @Test
    fun `POST admin projects rejects disallowed link hrefs with 400 JSON`() = runApiTest { client, cookie ->
        val disallowed = listOf(
            "javascript:alert(1)",
            "JavaScript:alert(1)",
            "data:text/html,<h1>x</h1>",
            "ftp://example.com/file",
            "file:///etc/passwd",
            "//evil.example.com",
            "/relative/path",
            "mailto:",
        )
        for (href in disallowed) {
            val body = validBody(links = """[{"label":"Bad","href":"$href"}]""")
            client.postProject(body, cookie).assertBadRequestJson("link href='$href'")
        }
    }

    @Test
    fun `POST admin projects rejects disallowed description link hrefs with 400 JSON`() = runApiTest { client, cookie ->
        val disallowed = listOf(
            "javascript:alert(1)",
            "JavaScript:alert(1)",
            "data:text/html,<h1>x</h1>",
            "ftp://example.com/file",
            "file:///etc/passwd",
            "//evil.example.com",
            "/relative/path",
            "mailto:",
        )
        for (href in disallowed) {
            val body = validBody(description = """[{"type":"link","label":"Bad","href":"$href"}]""")
            client.postProject(body, cookie).assertBadRequestJson("description link href='$href'")
        }
    }

    @Test
    fun `POST admin projects rejects each validation failure with 400 JSON`() = runApiTest { client, cookie ->
        for ((label, body) in invalidPayloads()) {
            client.postProject(body, cookie).assertBadRequestJson(label)
        }
    }

    @Test
    fun `POST admin projects rejects invalid slugs with 400 JSON`() = runApiTest { client, cookie ->
        val invalidSlugs = listOf("", "   ", "has spaces", "UPPERCASE", "Mixed-Case", "under_score", "dot.slug", "slash/slug")
        for (slug in invalidSlugs) {
            client.postProject(validBody(slug = slug), cookie).assertBadRequestJson("slug='$slug'")
        }
    }

    @Test
    fun `POST admin projects rejects unsafe image paths with 400 JSON`() = runApiTest { client, cookie ->
        val invalidImages = listOf(
            "https://evil.example.com/image.png",
            "http://evil.example.com/image.png",
            "javascript:alert(1)",
            "/img/../secret.png",
            "/api/uploads/not-a-uuid.png",
            "/api/uploads/not-a-uuid.exe",
        )
        for (image in invalidImages) {
            client.postProject(validBody(image = image), cookie).assertBadRequestJson("image='$image'")
        }
    }

    @Test
    fun `POST and PUT admin projects reject duplicate slug with 400 JSON`() = runApiTest { client, cookie ->
        val first = client.postProject(validBody(title = "First", slug = "unique-slug"), cookie)
        val firstBody = first.bodyAsText()
        assertEquals(HttpStatusCode.Created, first.status, "expected 201 but got ${first.status}: $firstBody")

        val duplicate = client.postProject(validBody(title = "Second", slug = "unique-slug"), cookie)
        val duplicateBody = duplicate.bodyAsText()
        assertEquals(
            HttpStatusCode.BadRequest,
            duplicate.status,
            "expected 400 for duplicate slug but got ${duplicate.status}: $duplicateBody",
        )
        assertEquals("slug already in use", json.decodeFromString(ErrorResponse.serializer(), duplicateBody).error)

        val second = client.postProject(validBody(title = "Second", slug = "another-slug"), cookie)
        val secondBody = second.bodyAsText()
        assertEquals(HttpStatusCode.Created, second.status, "expected 201 but got ${second.status}: $secondBody")
        val secondProject = json.decodeFromString(Project.serializer(), secondBody)

        val conflict = client.putProject(
            secondProject.id,
            validBody(title = "Second", slug = "unique-slug"),
            cookie,
        )
        val conflictBody = conflict.bodyAsText()
        assertEquals(
            HttpStatusCode.BadRequest,
            conflict.status,
            "expected 400 for duplicate slug on PUT but got ${conflict.status}: $conflictBody",
        )
        assertEquals("slug already in use", json.decodeFromString(ErrorResponse.serializer(), conflictBody).error)
    }

    @Test
    fun `POST admin projects rejects unauthenticated request with 401`() = runApiTest { client, _ ->
        val response = client.post("/admin/projects") {
            contentType(ContentType.Application.Json)
            setBody(validBody())
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.Unauthorized, response.status, "expected 401 but got ${response.status}: $body")
    }

    @Test
    fun `PUT admin projects updates valid project with https and mailto links`() = runApiTest { client, cookie ->
        val created = client.postProject(validBody(title = "Before Update"), cookie)
        val createdBody = created.bodyAsText()
        assertEquals(HttpStatusCode.Created, created.status, "expected 201 but got ${created.status}: $createdBody")
        val project = json.decodeFromString(Project.serializer(), createdBody)

        val updateBody = validBody(
            title = "After Update",
            links = """
                [
                  {"label":"Site","href":"https://example.com/updated"},
                  {"label":"Email","href":"mailto:updated@example.com"}
                ]
            """.trimIndent(),
        )
        val response = client.putProject(project.id, updateBody, cookie)
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "expected 200 but got ${response.status}: $body")
        assertEquals(
            "application/json",
            response.headers[HttpHeaders.ContentType].orEmpty().substringBefore(';').trim(),
            "expected JSON content type",
        )

        val updated = json.decodeFromString(Project.serializer(), body)
        assertEquals("After Update", updated.title)
        assertEquals(
            listOf("https://example.com/updated", "mailto:updated@example.com"),
            updated.links.map { it.href },
        )
    }

    @Test
    fun `PUT admin projects rejects each validation failure with 400 JSON`() = runApiTest { client, cookie ->
        val created = client.postProject(validBody(title = "Target Project"), cookie)
        val createdBody = created.bodyAsText()
        assertEquals(HttpStatusCode.Created, created.status, "expected 201 but got ${created.status}: $createdBody")
        val project = json.decodeFromString(Project.serializer(), createdBody)

        for ((label, body) in invalidPayloads()) {
            client.putProject(project.id, body, cookie).assertBadRequestJson(label)
        }
    }
}
