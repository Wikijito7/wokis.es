package wokis.api

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

class SeedParityTest {
    @TempDir
    lateinit var tempDir: Path

    private data class ExpectedCard(
        val title: String,
        val image: String,
        val languageClasses: List<String>,
    )

    // Mirrors the 23 seeded project cards in source order (10 original + 13 appended).
    // Original <img src="img/<file>"> values are exposed by the API as "/img/<file>".
    private val originalProjectCards = listOf(
        ExpectedCard("Project Finance", "/img/projectfinance.png", listOf("kotlin")),
        ExpectedCard("Project Finance Server", "/img/projectfinance.png", listOf("kotlin")),
        ExpectedCard("ProjectAlpha", "/img/pa.png", listOf("java")),
        ExpectedCard("CardsCardsCards", "/img/ccc.png", listOf("java")),
        ExpectedCard("Anytime", "/img/anytime.png", listOf("javascript", "kotlin", "sass")),
        ExpectedCard("ECIBot", "/img/icon-192.png", listOf("python")),
        ExpectedCard("Keepit", "/img/keepit.png", listOf("python")),
        ExpectedCard("Spanish Card Game", "/img/icon-192.png", listOf("python")),
        ExpectedCard("LifeProject", "/img/icon-192.png", listOf("java")),
        ExpectedCard("SpaceDroid", "/img/logospacedroid.png", listOf("java")),
        ExpectedCard("Model Usage", "/img/icon-192.png", listOf("typescript")),
        ExpectedCard("opencode-wlib", "/img/icon-192.png", listOf("typescript")),
        ExpectedCard("OpenCode Notifications", "/img/icon-192.png", listOf("typescript")),
        ExpectedCard("Persona Injector", "/img/icon-192.png", listOf("typescript")),
        ExpectedCard("Skills and Agents", "/img/icon-192.png", listOf("typescript")),
        ExpectedCard("ECIBotKt", "/img/icon-192.png", listOf("kotlin")),
        ExpectedCard("ECIBot Web", "/img/icon-192.png", listOf("javascript", "sass")),
        ExpectedCard("ECIBot Server", "/img/icon-192.png", listOf("kotlin")),
        ExpectedCard("shiny-tribble", "/img/icon-192.png", listOf("kotlin")),
        ExpectedCard("Didactic Potato", "/img/icon-192.png", listOf("kotlin")),
        ExpectedCard("effective-spork", "/img/icon-192.png", listOf("cpp")),
        ExpectedCard("DataAPI", "/img/icon-192.png", listOf("kotlin")),
        ExpectedCard("ane", "/img/icon-192.png", listOf("java", "kotlin")),
    )

    // Mirrors the 5 project cards in index.html in source order.
    // Note: index.html previously labelled the second card "Project Finance-Server" (hyphen).
    // By senior decision the hyphen was intentionally dropped everywhere; the canonical
    // title renders as "Project Finance Server" (space) on the homepage too.
    private val homepageProjectCards = listOf(
        ExpectedCard("Project Finance", "/img/projectfinance.png", listOf("kotlin")),
        ExpectedCard("Project Finance Server", "/img/projectfinance.png", listOf("kotlin")),
        ExpectedCard("ProjectAlpha", "/img/pa.png", listOf("java")),
        ExpectedCard("Anytime", "/img/anytime.png", listOf("javascript", "kotlin", "sass")),
        ExpectedCard("ECIBot", "/img/icon-192.png", listOf("python")),
    )

    private val json = Json {
        encodeDefaults = true
        classDiscriminator = "type"
    }

    private fun seededRepository(): ProjectRepository =
        ProjectRepository(createDatabase(tempDir.resolve("seed-parity.db").toString()))

    private fun Project.languageClasses(): List<String> = languages.map { it.className }

    @Test
    fun `seeded projects match original card titles in source order`() {
        val projects = seededRepository().listAll()

        assertEquals(23, projects.size)
        assertEquals(originalProjectCards.map { it.title }, projects.map { it.title })
        assertEquals(
            listOf("Spanish Card Game"),
            projects.filter { !it.visible }.map { it.title },
            "Spanish Card Game is the only hidden seed",
        )
    }

    @Test
    fun `seeded projects have sequential sort order matching original card order`() {
        val projects = seededRepository().listAll()

        assertEquals((1..23).toList(), projects.map { it.sortOrder })
        assertEquals(originalProjectCards.map { it.title }, projects.map { it.title })
    }

    @Test
    fun `seeded projects use original image paths`() {
        val projects = seededRepository().listAll()

        assertEquals(originalProjectCards.map { it.image }, projects.map { it.image })
        assertTrue(projects.all { it.image.startsWith("/img/") })
    }

    @Test
    fun `seeded projects use original language dot classes`() {
        val projects = seededRepository().listAll()

        assertEquals(
            originalProjectCards.map { it.languageClasses },
            projects.map { it.languageClasses() },
        )
    }

    @Test
    fun `seeded featured projects match the homepage cards`() {
        val repository = seededRepository()
        val allProjects = repository.listAll()
        val featuredProjects = allProjects.filter { it.featured }

        assertEquals(5, featuredProjects.size)
        assertEquals(homepageProjectCards.map { it.title }, featuredProjects.map { it.title })
        assertEquals(homepageProjectCards.map { it.image }, featuredProjects.map { it.image })
        assertEquals(
            homepageProjectCards.map { it.languageClasses },
            featuredProjects.map { it.languageClasses() },
        )
        assertEquals(listOf(1, 2, 3, 5, 6), featuredProjects.map { it.sortOrder })

        val visibleProjects = repository.listVisible()
        assertEquals(22, visibleProjects.size)
        assertEquals(5, visibleProjects.count { it.featured })
        assertTrue(visibleProjects.none { it.title == "Spanish Card Game" })
    }

    @Test
    fun `projectAlpha and CardsCardsCards descriptions contain the Cadox link segment`() {
        val projects = seededRepository().listAll()
        val expectedLink = DescriptionSegment.Link(label = "Cadox", href = "https://cadox8.es")

        for (title in listOf("ProjectAlpha", "CardsCardsCards")) {
            val project = projects.single { it.title == title }
            assertTrue(project.description.contains(expectedLink))

            val linkSegments = project.description.filterIsInstance<DescriptionSegment.Link>()
            assertEquals(listOf(expectedLink), linkSegments)

            val encoded = json.encodeToString(DescriptionSegment.serializer(), expectedLink)
            assertTrue(encoded.contains("\"type\":\"link\""))
            assertTrue(encoded.contains("\"label\":\"Cadox\""))
            assertTrue(encoded.contains("\"href\":\"https://cadox8.es\""))
        }
    }

    // By senior decision there is no hyphen anywhere: the homepage hyphen label
    // "Project Finance-Server" was intentionally dropped. Every seed therefore has
    // featuredTitle == null and the canonical title/description are hyphen-less:
    // "Project Finance Server" and "Project Finance Server is...".
    @Test
    fun `no seed has a featuredTitle because the homepage hyphen was intentionally dropped`() {
        val projects = seededRepository().listAll()

        assertEquals(23, projects.size)
        assertTrue(
            projects.all { it.featuredTitle == null },
            "every seed must have featuredTitle == null after dropping the hyphen",
        )

        val financeServer = projects.single { it.title == "Project Finance Server" }
        assertEquals("Project Finance Server", financeServer.title)
        val firstText = (financeServer.description.first() as DescriptionSegment.Text).text
        assertTrue(
            firstText.startsWith("Project Finance Server is"),
            "canonical description must start hyphen-less, got: $firstText",
        )
    }

    @Test
    fun `lifeProject has zero links`() {
        val lifeProject = seededRepository().listAll().single { it.title == "LifeProject" }

        assertTrue(lifeProject.links.isEmpty())
    }

    @Test
    fun `seeded projects have unique non-blank url-safe slugs`() {
        val projects = seededRepository().listAll()
        val expectedSlugs = listOf(
            "project-finance",
            "project-finance-server",
            "project-alpha",
            "cardscardscards",
            "anytime",
            "ecibot",
            "keepit",
            "spanish-card-game",
            "lifeproject",
            "spacedroid",
            "opencode-model-usage",
            "opencode-wlib",
            "opencode-notification",
            "opencode-persona-injector",
            "skills-and-agents",
            "ecibotkt",
            "ecibot-web",
            "ecibot-server",
            "shiny-tribble",
            "didactic-potato",
            "effective-spork",
            "dataapi",
            "ane",
        )
        val slugPattern = Regex("^[a-z0-9-]+$")

        assertEquals(23, projects.size)
        assertEquals(23, projects.map { it.slug }.toSet().size)
        assertTrue(
            projects.all { it.slug.isNotBlank() },
            "every seed must have a non-blank slug, got: ${projects.map { it.slug }}",
        )
        assertTrue(
            projects.all { slugPattern.matches(it.slug) },
            "every slug must match ^[a-z0-9-]+$, got: ${projects.map { it.slug }}",
        )
        assertEquals(expectedSlugs, projects.map { it.slug })
    }

    @Test
    fun `seeded projects use the year started convention`() {
        val projects = seededRepository().listAll()
        val expectedYears = mapOf(
            "Project Finance" to 2022,
            "Project Finance Server" to 2022,
            "ProjectAlpha" to 2015,
            "CardsCardsCards" to 2018,
            "Anytime" to 2020,
            "ECIBot" to 2021,
            "Keepit" to 2020,
            "Spanish Card Game" to 2020,
            "LifeProject" to 2017,
            "SpaceDroid" to 2019,
            "Model Usage" to 2026,
            "opencode-wlib" to 2026,
            "OpenCode Notifications" to 2026,
            "Persona Injector" to 2026,
            "Skills and Agents" to 2026,
            "ECIBotKt" to 2024,
            "ECIBot Web" to 2023,
            "ECIBot Server" to 2023,
            "shiny-tribble" to 2025,
            "Didactic Potato" to 2026,
            "effective-spork" to 2025,
            "DataAPI" to 2021,
            "ane" to 2019,
        )

        assertEquals(expectedYears.keys, projects.map { it.title }.toSet())
        projects.forEach { project ->
            assertEquals(
                expectedYears[project.title],
                project.year,
                "unexpected year for ${project.title}",
            )
        }
    }

    @Test
    fun `seeded projects expose real long-form metadata, gallery, tags, year and sections`() {
        val projects = seededRepository().listAll()
        val galleryPattern = Regex("^/img/[A-Za-z0-9._-]+$")
        val allowedBlockTypes = setOf("heading", "paragraph", "image", "quote")

        assertEquals(23, projects.size)
        projects.forEach { project ->
            assertTrue(
                project.longDescription.isNotEmpty(),
                "seed ${project.slug} must have a non-empty longDescription",
            )
            assertTrue(
                project.longDescription != project.description,
                "seed ${project.slug} must have longDescription distinct from description",
            )
            assertTrue(
                project.gallery.isNotEmpty(),
                "seed ${project.slug} must have a non-empty gallery",
            )
            assertTrue(
                project.gallery.all { galleryPattern.matches(it.image) },
                "seed ${project.slug} gallery paths must match ^/img/[A-Za-z0-9._-]+$, got: ${project.gallery.map { it.image }}",
            )
            assertTrue(
                project.tags.isNotEmpty(),
                "seed ${project.slug} must have non-empty tags",
            )
            assertEquals(
                project.tags.toSet().size,
                project.tags.size,
                "seed ${project.slug} tags must be unique, got: ${project.tags}",
            )
            val year = project.year
            assertTrue(
                year != null && year in 1900..2100,
                "seed ${project.slug} must have a year in 1900..2100, got: $year",
            )
            assertTrue(
                project.sections.isNotEmpty(),
                "seed ${project.slug} must have non-empty sections",
            )
            assertTrue(
                project.sections.size <= MAX_CONTENT_BLOCKS,
                "seed ${project.slug} must have at most $MAX_CONTENT_BLOCKS sections, got: ${project.sections.size}",
            )
            assertTrue(
                project.sections.any { it is ContentBlock.Heading },
                "seed ${project.slug} sections must include a Heading block",
            )
            assertTrue(
                project.sections.any { it is ContentBlock.Paragraph },
                "seed ${project.slug} sections must include a Paragraph block",
            )
            project.sections.forEach { block ->
                val encoded = json.encodeToString(ContentBlock.serializer(), block)
                val type = json.parseToJsonElement(encoded).jsonObject.getValue("type").jsonPrimitive.content
                assertTrue(
                    type in allowedBlockTypes,
                    "seed ${project.slug} section block must use a valid type discriminator, got: $type",
                )
            }
        }
    }
}
