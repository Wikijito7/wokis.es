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
    ): String = """
        {
          "title": "$title",
          "description": $description,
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
        "disallowed language className" to validBody(
            languages = """[{"label":"Ruby","className":"ruby"}]""",
        ),
        "blank language label" to validBody(
            languages = """[{"label":"   ","className":"kotlin"}]""",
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
    fun `POST admin projects rejects disallowed language className with 400 JSON`() = runApiTest { client, cookie ->
        val disallowed = listOf("ruby", "typescript", "c++", "Kotlin", "JAVA", "sasss", "")
        for (className in disallowed) {
            val body = validBody(languages = """[{"label":"Some","className":"$className"}]""")
            client.postProject(body, cookie).assertBadRequestJson("className='$className'")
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
