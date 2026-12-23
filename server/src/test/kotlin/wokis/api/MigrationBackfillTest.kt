package wokis.api

import io.ktor.client.request.get
import io.ktor.client.statement.bodyAsText
import io.ktor.http.HttpStatusCode
import io.ktor.server.testing.testApplication
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path
import java.sql.Connection
import java.sql.DriverManager

/**
 * Regression tests for legacy-database migration and the detail-field backfill performed by
 * [createDatabase] and [ProjectRepository.backfillDetailFields].
 */
class MigrationBackfillTest {

    @TempDir
    lateinit var tempDir: Path

    private val legacyColumns = listOf(
        "id", "title", "description", "image", "image_alt", "languages", "links",
        "visible", "featured", "sort_order", "featured_title", "created_at", "updated_at",
    )

    private val financeDescriptionJson =
        """[{"type":"text","text":"Track deposits and expenses each month."}]"""
    private val customDescriptionJson =
        """[{"type":"text","text":"A hand-crafted custom app."}]"""
    private val languagesJson = """[{"label":"Kotlin","className":"kotlin"}]"""
    private val linksJson = """[{"label":"GitHub","href":"https://github.com/example/app"}]"""

    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
        classDiscriminator = "type"
    }

    private fun testConfig(dbPath: Path) = AppConfig(
        dbPath = dbPath.toString(),
        adminPassword = "test-admin-password",
        sessionSecret = "test-session-secret",
        uploadsDir = tempDir.resolve("uploads").toString(),
    )

    private fun withConnection(path: Path, block: (Connection) -> Unit) {
        DriverManager.getConnection("jdbc:sqlite:${path.toAbsolutePath()}").use { conn ->
            block(conn)
        }
    }

    private fun createLegacyDatabase(path: Path, languages: String = languagesJson) {
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.execute(
                    """
                    CREATE TABLE projects (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        title TEXT,
                        description TEXT,
                        image TEXT,
                        image_alt TEXT,
                        languages TEXT,
                        links TEXT,
                        visible INTEGER DEFAULT 1,
                        featured INTEGER DEFAULT 0,
                        sort_order INTEGER DEFAULT 0,
                        featured_title TEXT,
                        created_at TEXT,
                        updated_at TEXT
                    )
                    """.trimIndent(),
                )
                st.execute(
                    """
                    INSERT INTO projects
                        (title, description, image, image_alt, languages, links,
                         visible, featured, sort_order, featured_title, created_at, updated_at)
                    VALUES
                        ('Project Finance', '$financeDescriptionJson', '/img/projectfinance.png',
                         'logo project finance', '$languages', '$linksJson',
                         1, 0, 1, NULL, '2024-01-01T00:00:00Z', '2024-01-01T00:00:00Z')
                    """.trimIndent(),
                )
                st.execute(
                    """
                    INSERT INTO projects
                        (title, description, image, image_alt, languages, links,
                         visible, featured, sort_order, featured_title, created_at, updated_at)
                    VALUES
                        ('My Custom App!', '$customDescriptionJson', '/img/custom.png',
                         'custom logo', '$languages', '$linksJson',
                         1, 0, 2, NULL, '2024-02-01T00:00:00Z', '2024-02-01T00:00:00Z')
                    """.trimIndent(),
                )
            }
        }
    }

    private fun rawColumnNames(path: Path): List<String> {
        val columns = mutableListOf<String>()
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.executeQuery("PRAGMA table_info(projects)").use { rs ->
                    while (rs.next()) columns += rs.getString("name")
                }
            }
        }
        return columns
    }

    private fun rawRowsFromLegacyColumns(path: Path): List<Map<String, Any?>> {
        val rows = mutableListOf<Map<String, Any?>>()
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.executeQuery(
                    "SELECT ${legacyColumns.joinToString(", ")} FROM projects ORDER BY id ASC",
                ).use { rs ->
                    while (rs.next()) {
                        rows += legacyColumns.associateWith { rs.getObject(it) }
                    }
                }
            }
        }
        return rows
    }

    private fun rawLanguageRows(path: Path): List<Pair<String?, String?>> {
        val rows = mutableListOf<Pair<String?, String?>>()
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.executeQuery("SELECT languages, updated_at FROM projects ORDER BY id ASC").use { rs ->
                    while (rs.next()) {
                        rows += rs.getString("languages") to rs.getString("updated_at")
                    }
                }
            }
        }
        return rows
    }

    private fun setAllUpdatedAt(path: Path, value: String) {
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.execute("UPDATE projects SET updated_at = '$value'")
            }
        }
    }

    private fun createUpgradedDatabase(path: Path) {
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.execute(
                    """
                    CREATE TABLE projects (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        title TEXT,
                        description TEXT,
                        image TEXT,
                        image_alt TEXT,
                        languages TEXT,
                        links TEXT,
                        visible INTEGER DEFAULT 1,
                        featured INTEGER DEFAULT 0,
                        sort_order INTEGER DEFAULT 0,
                        featured_title TEXT,
                        slug TEXT NOT NULL DEFAULT '',
                        long_description TEXT NOT NULL DEFAULT '[]',
                        gallery TEXT NOT NULL DEFAULT '[]',
                        year INTEGER,
                        tags TEXT NOT NULL DEFAULT '[]',
                        sections TEXT DEFAULT '[]',
                        created_at TEXT,
                        updated_at TEXT
                    )
                    """.trimIndent(),
                )
                val rows = listOf(
                    Triple("Project Finance", "project-finance", null),
                    Triple("ECIBot", "ecibot", null),
                    Triple("SpaceDroid", "spacedroid", null),
                    Triple("CardsCardsCards", "cardscardscards", null),
                    Triple("Mystery Project", "mystery-project", null),
                    Triple("Anytime", "anytime", 1999),
                )
                rows.forEachIndexed { index, (title, slug, year) ->
                    val yearSql = year?.toString() ?: "NULL"
                    st.execute(
                        """
                        INSERT INTO projects
                            (title, description, image, image_alt, languages, links,
                             visible, featured, sort_order, featured_title, slug,
                             long_description, gallery, year, tags, sections, created_at, updated_at)
                        VALUES
                            ('$title', '$financeDescriptionJson', '/img/$slug.png',
                             'logo $slug', '$languagesJson', '$linksJson',
                             1, 0, ${index + 1}, NULL, '$slug',
                             '[]', '[]', $yearSql, '[]', '[]',
                             '2024-01-01T00:00:00Z', '2024-01-01T00:00:00Z')
                        """.trimIndent(),
                    )
                }
            }
        }
    }

    private fun rawBackfillRows(path: Path): List<Triple<Int?, String?, String?>> {
        val rows = mutableListOf<Triple<Int?, String?, String?>>()
        withConnection(path) { conn ->
            conn.createStatement().use { st ->
                st.executeQuery("SELECT year, languages, updated_at FROM projects ORDER BY id ASC").use { rs ->
                    while (rs.next()) {
                        val year = rs.getObject("year")?.let { (it as Number).toInt() }
                        rows += Triple(year, rs.getString("languages"), rs.getString("updated_at"))
                    }
                }
            }
        }
        return rows
    }

    @Test
    fun `legacy rows without language colors are hydrated on startup while labels classNames and unknown entries are preserved`() = testApplication {
        val dbPath = tempDir.resolve("legacy-colors.db")
        val legacyLanguagesJson =
            """[{"label":"Javascript","className":"javascript"},{"label":"Kotlin","className":"kotlin"},{"label":"Ruby","className":"ruby"}]"""
        createLegacyDatabase(dbPath, legacyLanguagesJson)

        application { module(testConfig(dbPath)) }

        val response = client.get("/projects")
        assertEquals(HttpStatusCode.OK, response.status)
        val projects = json.decodeFromString<List<Project>>(response.bodyAsText())
        assertEquals(2, projects.size)

        val expected = listOf(
            Language("Javascript", "javascript", "#f1e05a"),
            Language("Kotlin", "kotlin", "#A97BFF"),
            Language("Ruby", "ruby", null),
        )
        assertTrue(projects.all { it.languages == expected }, "unexpected languages: ${projects.map { it.languages }}")
        val ruby = projects.first().languages.single { it.className == "ruby" }
        assertEquals("Ruby", ruby.label)
        assertNull(ruby.color)
    }

    @Test
    fun `legacy language color backfill is idempotent and does not rewrite rows on a second startup`() {
        val dbPath = tempDir.resolve("legacy-colors-idempotent.db")
        val legacyLanguagesJson =
            """[{"label":"Javascript","className":"javascript"},{"label":"Kotlin","className":"kotlin"},{"label":"Ruby","className":"ruby"}]"""
        createLegacyDatabase(dbPath, legacyLanguagesJson)

        val firstDb = createDatabase(dbPath.toString())
        val first = ProjectRepository(firstDb).listAll()
        val firstRaw = rawLanguageRows(dbPath)
        assertEquals("#f1e05a", first.first().languages[0].color)
        assertEquals("#A97BFF", first.first().languages[1].color)
        assertNull(first.first().languages[2].color)

        // Mark the rows so any write on the next pass is observable even within the same timestamp resolution.
        setAllUpdatedAt(dbPath, "sentinel-unchanged")

        val secondDb = createDatabase(dbPath.toString())
        val second = ProjectRepository(secondDb).listAll()
        val secondRaw = rawLanguageRows(dbPath)

        assertEquals(first, second)
        assertEquals(firstRaw.map { it.first }, secondRaw.map { it.first })
        assertEquals(List(secondRaw.size) { "sentinel-unchanged" }, secondRaw.map { it.second })
    }

    @Test
    fun `fresh seeded database already has language colors and color backfill makes no changes`() {
        val dbPath = tempDir.resolve("fresh-seeded-colors.db")
        val db = createDatabase(dbPath.toString())
        val repository = ProjectRepository(db)
        val projects = repository.listAll()
        assertTrue(projects.isNotEmpty())
        val beforeRaw = rawLanguageRows(dbPath)

        val expectedColors = LanguageRegistry.entries.associate { it.className to it.color }
        val languages = projects.flatMap { it.languages }
        assertTrue(languages.isNotEmpty())
        assertTrue(languages.all { it.color != null }, "seeded languages should already have colors")
        assertTrue(
            languages.all { it.color == expectedColors[it.className] },
            "seeded language colors should match the registry: $languages",
        )

        setAllUpdatedAt(dbPath, "sentinel-fresh")
        repository.backfillLanguageColors()

        val afterBackfillRaw = rawLanguageRows(dbPath)
        assertEquals(beforeRaw.map { it.first }, afterBackfillRaw.map { it.first })
        assertEquals(List(afterBackfillRaw.size) { "sentinel-fresh" }, afterBackfillRaw.map { it.second })

        val restarted = ProjectRepository(createDatabase(dbPath.toString())).listAll()
        assertEquals(projects, restarted)
        val restartedRaw = rawLanguageRows(dbPath)
        assertEquals(beforeRaw.map { it.first }, restartedRaw.map { it.first })
        assertEquals(List(restartedRaw.size) { "sentinel-fresh" }, restartedRaw.map { it.second })
    }

    @Test
    fun `legacy database is migrated and backfilled with expected slugs and values`() {
        val dbPath = tempDir.resolve("legacy.db")
        createLegacyDatabase(dbPath)

        val db = createDatabase(dbPath.toString())
        val projects = ProjectRepository(db).listAll()

        // seedIfEmpty must not insert the seed set because the legacy table already had rows.
        assertEquals(2, projects.size)

        val finance = projects.single { it.title == "Project Finance" }
        val custom = projects.single { it.title == "My Custom App!" }

        assertEquals("project-finance", finance.slug)
        assertEquals("my-custom-app", custom.slug)
        assertTrue(finance.slug.isNotBlank())
        assertTrue(custom.slug.isNotBlank())
        assertTrue(finance.slug != custom.slug)

        // Seed-matched row takes the seed's long description, gallery, tags, year and sections.
        val seedFinance = SeedData.projects.single { it.title == "Project Finance" }
        assertEquals(seedFinance.longDescription, finance.longDescription)
        assertEquals(seedFinance.gallery, finance.gallery)
        assertEquals(seedFinance.tags, finance.tags)
        assertEquals(seedFinance.year, finance.year)
        assertEquals(seedFinance.sections, finance.sections)
        assertTrue(finance.gallery.isNotEmpty())
        assertTrue(finance.tags.isNotEmpty())
        assertNotNull(finance.year)
        assertTrue(finance.sections.isNotEmpty())

        // Custom row (no matching seed) falls back to description and keeps empty/null defaults.
        assertEquals(
            listOf<DescriptionSegment>(DescriptionSegment.Text("A hand-crafted custom app.")),
            custom.longDescription,
        )
        assertEquals(emptyList<GalleryImage>(), custom.gallery)
        assertEquals(emptyList<String>(), custom.tags)
        assertNull(custom.year)
        assertEquals(
            listOf<ContentBlock>(
                ContentBlock.Paragraph(listOf(DescriptionSegment.Text("A hand-crafted custom app."))),
            ),
            custom.sections,
        )

        // New columns were added by the migrations (in addition to legacy ones).
        val columns = rawColumnNames(dbPath)
        assertTrue(columns.containsAll(legacyColumns), "legacy columns missing: $columns")
        assertTrue(
            columns.containsAll(listOf("slug", "long_description", "gallery", "year", "tags", "sections")),
            "new columns missing: $columns",
        )

        // Original fields preserved.
        assertEquals("/img/projectfinance.png", finance.image)
        assertEquals("logo project finance", finance.imageAlt)
        assertEquals("/img/custom.png", custom.image)
        assertEquals("custom logo", custom.imageAlt)
        assertEquals(1, finance.languages.size)
        assertEquals("Kotlin", finance.languages.single().label)
        assertEquals(1, custom.links.size)
        assertEquals("GitHub", custom.links.single().label)
        assertEquals(true, finance.visible)
        assertEquals(true, custom.visible)
        assertEquals(1, finance.sortOrder)
        assertEquals(2, custom.sortOrder)

        // Raw legacy columns unchanged for the backfilled rows.
        val raw = rawRowsFromLegacyColumns(dbPath)
        assertEquals(2, raw.size)
        assertEquals("Project Finance", raw[0]["title"])
        assertEquals(financeDescriptionJson, raw[0]["description"])
        assertEquals("/img/projectfinance.png", raw[0]["image"])
        assertEquals("My Custom App!", raw[1]["title"])
        assertEquals(customDescriptionJson, raw[1]["description"])
        assertEquals("/img/custom.png", raw[1]["image"])
        assertNotNull(raw[0]["created_at"])
    }

    @Test
    fun `running createDatabase repeatedly is idempotent and preserves values`() {
        val dbPath = tempDir.resolve("legacy.db")
        createLegacyDatabase(dbPath)

        val firstDb = createDatabase(dbPath.toString())
        val first = ProjectRepository(firstDb).listAll()
        val firstRaw = rawRowsFromLegacyColumns(dbPath)

        // Second open must neither throw nor insert rows nor change backfilled fields.
        val secondDb = createDatabase(dbPath.toString())
        val second = ProjectRepository(secondDb).listAll()

        assertEquals(2, second.size)
        assertEquals(first.map { it.id }, second.map { it.id })
        assertEquals(first.map { it.slug }, second.map { it.slug })
        assertEquals(first.map { it.longDescription }, second.map { it.longDescription })
        assertEquals(first.map { it.gallery }, second.map { it.gallery })
        assertEquals(first.map { it.tags }, second.map { it.tags })
        assertEquals(first.map { it.year }, second.map { it.year })
        assertEquals(first, second)
        assertEquals(firstRaw, rawRowsFromLegacyColumns(dbPath))

        // Third open as well.
        val third = ProjectRepository(createDatabase(dbPath.toString())).listAll()
        assertEquals(first, third)
    }

    @Test
    fun `legacy rows with existing slugs and null years get seeded years on startup without touching unknown or existing years`() = testApplication {
        val dbPath = tempDir.resolve("legacy-years.db")
        createUpgradedDatabase(dbPath)

        application { module(testConfig(dbPath)) }

        val response = client.get("/projects")
        assertEquals(HttpStatusCode.OK, response.status)
        val projects = json.decodeFromString<List<Project>>(response.bodyAsText())
        assertEquals(6, projects.size)

        val seedYearsByTitle = SeedData.projects.associate { it.title to it.year }
        val seededTitles = listOf("Project Finance", "ECIBot", "SpaceDroid", "CardsCardsCards")
        for (title in seededTitles) {
            val project = projects.single { it.title == title }
            assertEquals(seedYearsByTitle[title], project.year, "unexpected year for $title")
        }
        assertEquals(2021, projects.single { it.title == "ECIBot" }.year)
        assertEquals(2018, projects.single { it.title == "CardsCardsCards" }.year)
        assertEquals(2019, projects.single { it.title == "SpaceDroid" }.year)

        val mystery = projects.single { it.title == "Mystery Project" }
        assertNull(mystery.year)
        assertEquals("mystery-project", mystery.slug)

        val anytime = projects.single { it.title == "Anytime" }
        assertEquals(1999, anytime.year)
    }

    @Test
    fun `project year backfill is idempotent and does not rewrite rows on a second startup`() {
        val dbPath = tempDir.resolve("legacy-years-idempotent.db")
        createUpgradedDatabase(dbPath)

        val firstDb = createDatabase(dbPath.toString())
        val first = ProjectRepository(firstDb).listAll()
        val firstRaw = rawBackfillRows(dbPath)
        assertTrue(
            first.all { it.year != null || it.title == "Mystery Project" },
            "unexpected years: ${first.map { it.title to it.year }}",
        )

        // Mark the rows so any write on the next pass is observable even within the same timestamp resolution.
        setAllUpdatedAt(dbPath, "sentinel-years-unchanged")

        val secondDb = createDatabase(dbPath.toString())
        val second = ProjectRepository(secondDb).listAll()
        val secondRaw = rawBackfillRows(dbPath)

        assertEquals(first, second)
        assertEquals(firstRaw.map { it.first }, secondRaw.map { it.first })
        assertEquals(firstRaw.map { it.second }, secondRaw.map { it.second })
        assertEquals(List(secondRaw.size) { "sentinel-years-unchanged" }, secondRaw.map { it.third })
    }
}
