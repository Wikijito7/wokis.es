package wokis.api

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

    private fun withConnection(path: Path, block: (Connection) -> Unit) {
        DriverManager.getConnection("jdbc:sqlite:${path.toAbsolutePath()}").use { conn ->
            block(conn)
        }
    }

    private fun createLegacyDatabase(path: Path) {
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
                         'logo project finance', '$languagesJson', '$linksJson',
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
                         'custom logo', '$languagesJson', '$linksJson',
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
}
