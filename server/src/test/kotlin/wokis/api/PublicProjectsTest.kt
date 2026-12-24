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
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val ADMIN_PASSWORD = "test-admin-password"
private const val SESSION_SECRET = "test-session-secret"

private val json = Json {
    encodeDefaults = true
    ignoreUnknownKeys = true
    classDiscriminator = "type"
}

class PublicProjectsTest {
    @field:TempDir
    lateinit var tempDir: Path

    private fun appConfig() = AppConfig(
        dbPath = tempDir.resolve("projects.db").toString(),
        adminPassword = ADMIN_PASSWORD,
        sessionSecret = SESSION_SECRET,
    )

    @Test
    fun `GET projects returns all seeded visible projects ordered by sortOrder`() = testApplication {
        application { module(appConfig()) }

        val response = client.get("/projects")

        assertEquals(HttpStatusCode.OK, response.status)
        assertEquals(ContentType.Application.Json, response.contentType()?.withoutParameters())

        val body = response.bodyAsText()
        val projects = json.decodeFromString<List<Project>>(body)

        assertEquals(22, projects.size)
        assertTrue(projects.all { it.visible })
        assertEquals(5, projects.count { it.featured })
        assertEquals(
            listOf(1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23),
            projects.map { it.sortOrder },
        )
        val visibleSeeds = SeedData.projects.filter { it.visible }
        assertEquals(visibleSeeds.map { it.title }, projects.map { it.title })
        assertEquals(22, projects.map { it.id }.toSet().size)
        assertTrue(projects.none { it.title == "Spanish Card Game" })

        // Sealed DescriptionSegment values survive the round-trip with the "type" discriminator.
        val alpha = projects.single { it.title == "ProjectAlpha" }
        assertTrue(alpha.description.any { it is DescriptionSegment.Text })
        assertTrue(alpha.description.any { it is DescriptionSegment.Link })
    }

    @Test
    fun `hiding a project via authenticated admin PUT removes it from public projects`() = testApplication {
        application { module(appConfig()) }

        val initialResponse = client.get("/projects")
        assertEquals(HttpStatusCode.OK, initialResponse.status)
        val initial = json.decodeFromString<List<Project>>(initialResponse.bodyAsText())
        val target = initial.single { it.title == "ProjectAlpha" }
        assertTrue(target.visible)

        val cookie = loginCookie()

        val putResponse = client.put("/admin/projects/${target.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(target.toInput(isVisible = false)))
        }
        assertEquals(HttpStatusCode.OK, putResponse.status)
        val updated = json.decodeFromString<Project>(putResponse.bodyAsText())
        assertEquals(target.id, updated.id)
        assertFalse(updated.visible)
        assertEquals(target.title, updated.title)
        assertEquals(target.sortOrder, updated.sortOrder)

        val publicResponse = client.get("/projects")
        assertEquals(HttpStatusCode.OK, publicResponse.status)
        val publicBody = publicResponse.bodyAsText()
        val remaining = json.decodeFromString<List<Project>>(publicBody)

        assertEquals(21, remaining.size)
        assertTrue(remaining.none { it.id == target.id })
        assertTrue(remaining.all { it.visible })
        assertEquals(remaining.map { it.sortOrder }, remaining.map { it.sortOrder }.sorted())
        assertEquals(4, remaining.count { it.featured })
        assertFalse(remaining.any { it.title == target.title })

        // None of the hidden project's unique payload fragments may leak into the public response.
        assertFalse(publicBody.contains("ProjectAlpha"))
        assertFalse(publicBody.contains("/img/pa.png"))
        assertFalse(publicBody.contains("logo projectalpha"))
        assertFalse(publicBody.contains("Minecraft server co-developed"))
        assertFalse(publicBody.contains("github.com/cadox8/PA"))

        // The project still exists for admins, only its visibility changed.
        val adminListResponse = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.OK, adminListResponse.status)
        val adminProjects = json.decodeFromString<List<Project>>(adminListResponse.bodyAsText())
        assertEquals(23, adminProjects.size)
        assertFalse(adminProjects.single { it.id == target.id }.visible)
    }

    @Test
    fun `hiding a project via admin PUT preserves its sections and featuredTitle`() = testApplication {
        application { module(appConfig()) }

        val cookie = loginCookie()

        val adminBeforeResponse = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.OK, adminBeforeResponse.status)
        val adminBefore = json.decodeFromString<List<Project>>(adminBeforeResponse.bodyAsText())
        val target = adminBefore.single { it.title == "ProjectAlpha" }
        assertTrue(target.sections.isNotEmpty())

        val featuredTitle = "ProjectAlpha Featured"
        val setFeaturedResponse = client.put("/admin/projects/${target.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(target.toInput(isVisible = true).copy(featuredTitle = featuredTitle)))
        }
        assertEquals(HttpStatusCode.OK, setFeaturedResponse.status)
        val featured = json.decodeFromString<Project>(setFeaturedResponse.bodyAsText())
        assertEquals(featuredTitle, featured.featuredTitle)
        assertEquals(target.sections, featured.sections)
        assertTrue(featured.visible)

        val hideResponse = client.put("/admin/projects/${target.id}") {
            header(HttpHeaders.Cookie, cookie)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(featured.toInput(isVisible = false)))
        }
        assertEquals(HttpStatusCode.OK, hideResponse.status)

        val adminAfterResponse = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.OK, adminAfterResponse.status)
        val adminAfter = json.decodeFromString<List<Project>>(adminAfterResponse.bodyAsText())
        val hidden = adminAfter.single { it.id == target.id }
        assertFalse(hidden.visible)
        assertEquals(featuredTitle, hidden.featuredTitle)
        assertEquals(target.sections, hidden.sections)
    }

    @Test
    fun `PUT admin projects without authentication is rejected and leaves project public`() = testApplication {
        application { module(appConfig()) }

        val initial = json.decodeFromString<List<Project>>(client.get("/projects").bodyAsText())
        val target = initial.first()

        val putResponse = client.put("/admin/projects/${target.id}") {
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(target.toInput(isVisible = false)))
        }
        assertEquals(HttpStatusCode.Unauthorized, putResponse.status)

        val after = json.decodeFromString<List<Project>>(client.get("/projects").bodyAsText())
        assertEquals(22, after.size)
        val stillPublic = after.single { it.id == target.id }
        assertTrue(stillPublic.visible)
        assertEquals(target.featured, stillPublic.featured)
    }

    @Test
    fun `PUT admin projects with a forged session cookie is rejected and leaves project public`() = testApplication {
        application { module(appConfig()) }

        val initial = json.decodeFromString<List<Project>>(client.get("/projects").bodyAsText())
        val target = initial.first()

        val putResponse = client.put("/admin/projects/${target.id}") {
            header(HttpHeaders.Cookie, "wokis_admin=forged-session-value")
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(target.toInput(isVisible = false)))
        }
        assertEquals(HttpStatusCode.Unauthorized, putResponse.status)

        val after = json.decodeFromString<List<Project>>(client.get("/projects").bodyAsText())
        assertEquals(22, after.size)
        assertTrue(after.single { it.id == target.id }.visible)
    }

    @Test
    fun `hidden seed Spanish Card Game is excluded from public list and detail but present for admins`() = testApplication {
        application { module(appConfig()) }

        val listResponse = client.get("/projects")
        assertEquals(HttpStatusCode.OK, listResponse.status)
        val listBody = listResponse.bodyAsText()
        val publicProjects = json.decodeFromString<List<Project>>(listBody)
        assertEquals(22, publicProjects.size)
        assertTrue(publicProjects.none { it.title == "Spanish Card Game" })
        assertFalse(listBody.contains("Spanish Card Game"))
        assertFalse(listBody.contains("spanish-card-game"))

        val detailResponse = client.get("/projects/spanish-card-game")
        assertEquals(HttpStatusCode.NotFound, detailResponse.status)
        val error = json.decodeFromString<ErrorResponse>(detailResponse.bodyAsText())
        assertEquals("project not found", error.error)

        val cookie = loginCookie()
        val adminResponse = client.get("/admin/projects") {
            header(HttpHeaders.Cookie, cookie)
        }
        assertEquals(HttpStatusCode.OK, adminResponse.status)
        val adminProjects = json.decodeFromString<List<Project>>(adminResponse.bodyAsText())
        val hidden = adminProjects.single { it.title == "Spanish Card Game" }
        assertFalse(hidden.visible)
        assertEquals("spanish-card-game", hidden.slug)
    }

    private suspend fun ApplicationTestBuilder.loginCookie(): String {
        val response = client.post("/admin/login") {
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(LoginRequest(ADMIN_PASSWORD)))
        }
        assertEquals(HttpStatusCode.OK, response.status)

        val setCookie = response.headers.getAll(HttpHeaders.SetCookie)
            ?.firstOrNull { it.startsWith("wokis_admin=") }
        assertNotNull(setCookie)
        return setCookie!!.substringBefore(';')
    }

    private fun Project.toInput(isVisible: Boolean) = ProjectInput(
        title = title,
        description = description,
        image = image,
        imageAlt = imageAlt,
        languages = languages,
        links = links,
        visible = isVisible,
        featured = featured,
        sortOrder = sortOrder,
        slug = slug,
        longDescription = longDescription,
        gallery = gallery,
        year = year,
        tags = tags,
        featuredTitle = featuredTitle,
        sections = sections,
    )
}
