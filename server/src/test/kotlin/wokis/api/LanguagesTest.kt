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
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

class LanguagesTest {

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
        uploadsDir = tempDir.resolve("uploads").toString(),
    )

    private suspend fun ApplicationTestBuilder.loginCookie(): String {
        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(LoginRequest.serializer(), LoginRequest(TEST_PASSWORD)))
        }
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "login should succeed: $body")
        val setCookie = response.headers.getAll(HttpHeaders.SetCookie)
            ?.firstOrNull { it.startsWith("wokis_admin=") }
        assertNotNull(setCookie, "login response should set a session cookie")
        return setCookie!!.substringBefore(';')
    }

    private fun sampleInput(
        title: String = "Languages Test Project",
        slug: String = "languages-test-project",
        languages: List<Language> = listOf(Language("Ruby", "ruby", "#CC342D")),
    ) = ProjectInput(
        title = title,
        slug = slug,
        description = listOf(DescriptionSegment.Text("A sample description.")),
        image = "/img/test.png",
        imageAlt = "test logo",
        languages = languages,
        links = emptyList(),
        visible = true,
        featured = false,
        sortOrder = 99,
    )

    private suspend fun HttpClient.createProject(input: ProjectInput, cookie: String): Pair<HttpStatusCode, String> {
        val response = post("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), input))
        }
        return response.status to response.bodyAsText()
    }

    private suspend fun HttpClient.getLanguages(): List<Language> {
        val response = get("/languages")
        val body = response.bodyAsText()
        assertEquals(HttpStatusCode.OK, response.status, "GET /languages should return 200: $body")
        return json.decodeFromString(ListSerializer(Language.serializer()), body)
    }

    @Test
    fun `GET languages unauthenticated returns registry entries with colors`() = testApplication {
        application { module(appConfig()) }

        val response = client.get("/languages")
        val body = response.bodyAsText()

        assertEquals(HttpStatusCode.OK, response.status, "GET /languages should be public: $body")
        assertEquals(
            ContentType.Application.Json,
            response.contentType()?.withoutParameters(),
            "GET /languages should return JSON",
        )

        val languages = json.decodeFromString(ListSerializer(Language.serializer()), body)
        assertEquals(LanguageRegistry.entries, languages, "GET /languages must return exactly LanguageRegistry.entries")
        assertEquals(7, languages.size, "registry should expose exactly seven languages")

        // No admin session cookie is handed out by the public registry endpoint.
        val setCookies = response.headers.getAll(HttpHeaders.SetCookie)
        assertTrue(
            setCookies.orEmpty().none { it.startsWith("wokis_admin=", ignoreCase = true) },
            "GET /languages must not set the wokis_admin session cookie, got: $setCookies",
        )

        // Raw JSON carries the "color" field as #RRGGBB hex strings for every entry.
        assertTrue(body.contains("\"color\""), "GET /languages JSON must include the color field: $body")
        languages.forEach { language ->
            val color = language.color
            assertNotNull(color, "registry entry ${language.className} must carry a color")
            assertTrue(
                HEX_COLOR_REGEX.matches(color!!),
                "registry entry ${language.className} color must match #RRGGBB, got: $color",
            )
            assertTrue(
                body.contains(color),
                "raw JSON should contain the literal color $color for ${language.className}",
            )
        }
        assertEquals(
            listOf("kotlin", "typescript", "java", "python", "javascript", "sass", "cpp"),
            languages.map { it.className },
        )
    }

    @Test
    fun `GET projects returns seeded projects whose languages all have registry colors and valid classNames`() =
        testApplication {
            application { module(appConfig()) }

            val response = client.get("/projects")
            val body = response.bodyAsText()
            assertEquals(HttpStatusCode.OK, response.status, "GET /projects should return 200: $body")

            val projects = json.decodeFromString(ListSerializer(Project.serializer()), body)
            assertEquals(
                SeedData.projects.count { it.visible },
                projects.size,
                "all seeded visible projects should be public",
            )

            val byClassName = LanguageRegistry.entries.associateBy { it.className }
            val classPattern = Regex("^[a-z0-9-]+$")

            projects.forEach { project ->
                assertTrue(
                    project.languages.isNotEmpty(),
                    "project ${project.slug} should list at least one language",
                )
                project.languages.forEach { language ->
                    val color = language.color
                    assertNotNull(
                        color,
                        "project ${project.slug} language ${language.className} must carry a non-null color",
                    )
                    assertTrue(
                        HEX_COLOR_REGEX.matches(color!!),
                        "project ${project.slug} language ${language.className} color must match #RRGGBB, got: $color",
                    )
                    assertTrue(
                        classPattern.matches(language.className),
                        "project ${project.slug} language className must match ^[a-z0-9-]+\$, got: ${language.className}",
                    )
                    val registryEntry = byClassName[language.className]
                    assertNotNull(
                        registryEntry,
                        "project ${project.slug} language ${language.className} should exist in the registry",
                    )
                    assertEquals(
                        registryEntry,
                        language,
                        "seeded project ${project.slug} language should be the full registry entry (label, className, color)",
                    )
                }
            }
        }

    @Test
    fun `authenticated POST accepts a new non-registry language with a valid color`() = testApplication {
        application { module(appConfig()) }
        val cookie = loginCookie()

        val ruby = Language("Ruby", "ruby", "#CC342D")
        val input = sampleInput(languages = listOf(ruby))

        val (status, body) = client.createProject(input, cookie)
        assertEquals(HttpStatusCode.Created, status, "new language create should return 201: $body")

        val created = json.decodeFromString(Project.serializer(), body)
        assertEquals(listOf(ruby), created.languages, "created project should carry the new Ruby language")
        assertTrue(created.id > 0)
        assertTrue(
            LanguageRegistry.entries.none { it.className == "ruby" },
            "ruby must not be part of the static registry; it is accepted via validation only",
        )
    }

    @Test
    fun `POST rejects a language className that fails the slug pattern`() = testApplication {
        application { module(appConfig()) }
        val cookie = loginCookie()

        val input = sampleInput(languages = listOf(Language("Java", "Java", "#b07219")))

        val (status, body) = client.createProject(input, cookie)
        assertEquals(HttpStatusCode.BadRequest, status, "upper-case className should be rejected: $body")
        val error = json.decodeFromString(ErrorResponse.serializer(), body)
        assertTrue(
            error.error.contains("className"),
            "error should mention className, got: ${error.error}",
        )
    }

    @Test
    fun `POST rejects a language color that is not a hex triplet`() = testApplication {
        application { module(appConfig()) }
        val cookie = loginCookie()

        val input = sampleInput(languages = listOf(Language("Ruby", "ruby", "red")))

        val (status, body) = client.createProject(input, cookie)
        assertEquals(HttpStatusCode.BadRequest, status, "non-hex color should be rejected: $body")
        val error = json.decodeFromString(ErrorResponse.serializer(), body)
        assertTrue(
            error.error.contains("color"),
            "error should mention color, got: ${error.error}",
        )
    }

    @Test
    fun `GET languages is unchanged after project create update and delete`() = testApplication {
        application { module(appConfig()) }
        val cookie = loginCookie()

        val before = client.getLanguages()
        assertEquals(LanguageRegistry.entries, before)

        val input = sampleInput(languages = listOf(Language("Ruby", "ruby", "#CC342D")))
        val (createStatus, createBody) = client.createProject(input, cookie)
        assertEquals(HttpStatusCode.Created, createStatus, "create should succeed: $createBody")
        val created = json.decodeFromString(Project.serializer(), createBody)

        assertEquals(
            before,
            client.getLanguages(),
            "GET /languages must not change after creating a project with a new language",
        )

        val updateInput = input.copy(
            title = "Languages Test Project Updated",
            languages = listOf(Language("Ruby", "ruby", "#CC342D"), Language("Kotlin", "kotlin", "#A97BFF")),
        )
        val updateResponse = client.put("/admin/projects/${created.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(ProjectInput.serializer(), updateInput))
        }
        assertEquals(HttpStatusCode.OK, updateResponse.status, "update should succeed: ${updateResponse.bodyAsText()}")

        assertEquals(
            before,
            client.getLanguages(),
            "GET /languages must not change after updating a project's languages",
        )

        val deleteResponse = client.delete("/admin/projects/${created.id}") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.NoContent, deleteResponse.status)

        val after = client.getLanguages()
        assertEquals(before, after, "GET /languages must be unchanged after project CRUD")
        assertEquals(LanguageRegistry.entries, after)
        assertFalse(after.any { it.className == "ruby" }, "project languages must not leak into the registry")
    }

    @Test
    fun `GET languages includes newly registered TypeScript entry and typescript is a valid className for POST`() =
        testApplication {
            application { module(appConfig()) }

            val response = client.get("/languages")
            val body = response.bodyAsText()
            assertEquals(HttpStatusCode.OK, response.status, "GET /languages should return 200: $body")

            val languages = json.decodeFromString(ListSerializer(Language.serializer()), body)
            assertEquals(7, LanguageRegistry.entries.size, "registry should hold exactly seven entries")
            assertEquals(7, languages.size, "GET /languages should expose all seven registry entries")

            val typeScript = Language("TypeScript", "typescript", "#3178c6")
            assertEquals(
                typeScript,
                LanguageRegistry.entries.getOrNull(1),
                "TypeScript should be registered right after Kotlin",
            )
            assertTrue(
                typeScript in languages,
                "GET /languages should include TypeScript with color #3178c6: $body",
            )
            assertTrue(body.contains("\"typescript\""), "raw JSON should contain the typescript className: $body")
            assertTrue(body.contains("#3178c6"), "raw JSON should contain the TypeScript color #3178c6: $body")

            LanguageRegistry.entries.forEach { entry ->
                val color = entry.color
                assertNotNull(color, "registry entry ${entry.className} must carry a color")
                assertTrue(
                    HEX_COLOR_REGEX.matches(color!!),
                    "registry entry ${entry.className} color must match #RRGGBB, got: $color",
                )
            }

            val cookie = loginCookie()
            val registryBefore = LanguageRegistry.entries.toList()
            val input = sampleInput(languages = listOf(typeScript))

            val (status, createBody) = client.createProject(input, cookie)
            assertEquals(
                HttpStatusCode.Created,
                status,
                "typescript should be a valid className for an authenticated POST: $createBody",
            )
            val created = json.decodeFromString(Project.serializer(), createBody)
            assertTrue(created.id > 0)
            assertEquals(
                listOf(typeScript),
                created.languages,
                "created project should echo the TypeScript language with color #3178c6",
            )

            // The created project is persisted with the TypeScript language.
            val persistedResponse = client.get("/projects/${created.slug}")
            val persistedBody = persistedResponse.bodyAsText()
            assertEquals(
                HttpStatusCode.OK,
                persistedResponse.status,
                "created project with TypeScript should be retrievable: $persistedBody",
            )
            val persisted = json.decodeFromString(Project.serializer(), persistedBody)
            assertEquals(
                listOf(typeScript),
                persisted.languages,
                "persisted project should keep the TypeScript language",
            )

            // The registry itself remains unchanged: POST validation does not mutate it.
            assertEquals(registryBefore, LanguageRegistry.entries, "POST must not mutate LanguageRegistry.entries")
            assertEquals(
                registryBefore,
                client.getLanguages(),
                "GET /languages must remain unchanged after POSTing a TypeScript project",
            )
        }

    private companion object {
        const val TEST_PASSWORD = "test-admin-password"
        const val TEST_SESSION_SECRET = "test-session-secret"
    }
}
