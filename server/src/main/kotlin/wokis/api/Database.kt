package wokis.api

import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.neq
import org.jetbrains.exposed.v1.jdbc.Database
import org.jetbrains.exposed.v1.jdbc.SchemaUtils
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.transactions.transaction
import org.jetbrains.exposed.v1.jdbc.update
import java.io.File
import java.time.Instant

object Projects : Table("projects") {
    val id = integer("id").autoIncrement()
    val title = text("title")
    val description = text("description")
    val image = text("image")
    val imageAlt = text("image_alt")
    val languages = text("languages")
    val links = text("links")
    val visible = bool("visible").default(true)
    val featured = bool("featured").default(false)
    val sortOrder = integer("sort_order").default(0)
    val featuredTitle = text("featured_title").nullable()
    val slug = text("slug").default("")
    val longDescription = text("long_description").default("[]")
    val gallery = text("gallery").default("[]")
    val year = integer("year").nullable()
    val tags = text("tags").default("[]")
    val sections = text("sections").default("[]")
    val createdAt = text("created_at")
    val updatedAt = text("updated_at")

    override val primaryKey = PrimaryKey(id)
}

class ProjectRepository(private val db: Database) {
    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
        classDiscriminator = "type"
    }

    private val descriptionSerializer = ListSerializer(DescriptionSegment.serializer())
    private val languagesSerializer = ListSerializer(Language.serializer())
    private val linksSerializer = ListSerializer(Link.serializer())
    private val gallerySerializer = ListSerializer(GalleryImage.serializer())
    private val tagsSerializer = ListSerializer(String.serializer())
    private val sectionsSerializer = ListSerializer(ContentBlock.serializer())

    private fun <T> decodeListOrEmpty(raw: String?, serializer: KSerializer<List<T>>): List<T> =
        if (raw.isNullOrBlank()) emptyList()
        else runCatching { json.decodeFromString(serializer, raw) }.getOrDefault(emptyList())

    private fun ResultRow.toProject() = Project(
        id = this[Projects.id],
        title = this[Projects.title],
        description = json.decodeFromString(descriptionSerializer, this[Projects.description]),
        image = this[Projects.image],
        imageAlt = this[Projects.imageAlt],
        languages = json.decodeFromString(languagesSerializer, this[Projects.languages]),
        links = json.decodeFromString(linksSerializer, this[Projects.links]),
        visible = this[Projects.visible],
        featured = this[Projects.featured],
        sortOrder = this[Projects.sortOrder],
        featuredTitle = this[Projects.featuredTitle],
        slug = this[Projects.slug],
        longDescription = decodeListOrEmpty(this[Projects.longDescription], descriptionSerializer),
        gallery = decodeListOrEmpty(this[Projects.gallery], gallerySerializer),
        year = this[Projects.year],
        tags = decodeListOrEmpty(this[Projects.tags], tagsSerializer),
        sections = decodeListOrEmpty(this[Projects.sections], sectionsSerializer),
    )

    private fun normalizeFeaturedTitle(value: String?): String? =
        value?.trim()?.takeIf { it.isNotBlank() }

    fun listVisible(): List<Project> = transaction(db) {
        Projects.selectAll()
            .where { Projects.visible eq true }
            .orderBy(Projects.sortOrder to SortOrder.ASC, Projects.id to SortOrder.ASC)
            .map { it.toProject() }
    }

    fun listAll(): List<Project> = transaction(db) {
        Projects.selectAll()
            .orderBy(Projects.sortOrder to SortOrder.ASC, Projects.id to SortOrder.ASC)
            .map { it.toProject() }
    }

    fun create(input: ProjectInput): Project = transaction(db) {
        val now = Instant.now().toString()
        val newId = Projects.insert {
            it[title] = input.title
            it[description] = json.encodeToString(descriptionSerializer, input.description)
            it[image] = input.image
            it[imageAlt] = input.imageAlt
            it[languages] = json.encodeToString(languagesSerializer, input.languages)
            it[links] = json.encodeToString(linksSerializer, input.links)
            it[visible] = input.visible
            it[featured] = input.featured
            it[sortOrder] = input.sortOrder
            it[featuredTitle] = normalizeFeaturedTitle(input.featuredTitle)
            it[slug] = input.slug
            it[longDescription] = json.encodeToString(descriptionSerializer, input.longDescription)
            it[gallery] = json.encodeToString(gallerySerializer, input.gallery)
            it[year] = input.year
            it[tags] = json.encodeToString(tagsSerializer, input.tags)
            it[sections] = json.encodeToString(sectionsSerializer, input.sections)
            it[createdAt] = now
            it[updatedAt] = now
        } get Projects.id

        Projects.selectAll()
            .where { Projects.id eq newId }
            .single()
            .toProject()
    }

    fun update(id: Int, input: ProjectInput): Project? = transaction(db) {
        val updated = Projects.update({ Projects.id eq id }) {
            it[title] = input.title
            it[description] = json.encodeToString(descriptionSerializer, input.description)
            it[image] = input.image
            it[imageAlt] = input.imageAlt
            it[languages] = json.encodeToString(languagesSerializer, input.languages)
            it[links] = json.encodeToString(linksSerializer, input.links)
            it[visible] = input.visible
            it[featured] = input.featured
            it[sortOrder] = input.sortOrder
            it[featuredTitle] = normalizeFeaturedTitle(input.featuredTitle)
            it[slug] = input.slug
            it[longDescription] = json.encodeToString(descriptionSerializer, input.longDescription)
            it[gallery] = json.encodeToString(gallerySerializer, input.gallery)
            it[year] = input.year
            it[tags] = json.encodeToString(tagsSerializer, input.tags)
            it[sections] = json.encodeToString(sectionsSerializer, input.sections)
            it[updatedAt] = Instant.now().toString()
        }
        if (updated == 0) {
            null
        } else {
            Projects.selectAll()
                .where { Projects.id eq id }
                .single()
                .toProject()
        }
    }

    fun slugExists(slug: String, excludeId: Int? = null): Boolean = transaction(db) {
        Projects.selectAll()
            .where {
                if (excludeId == null) {
                    Projects.slug eq slug
                } else {
                    (Projects.slug eq slug) and (Projects.id neq excludeId)
                }
            }
            .limit(1)
            .any()
    }

    fun delete(id: Int): Boolean = transaction(db) {
        Projects.deleteWhere { Projects.id eq id } > 0
    }

    private fun slugify(title: String, id: Int): String =
        title.lowercase()
            .replace(Regex("[^a-z0-9]+"), "-")
            .trim('-')
            .ifBlank { "project-$id" }

    private fun sectionsJsonFor(row: ResultRow, seed: ProjectInput?): String {
        val sections: List<ContentBlock> = if (seed != null) {
            seed.sections
        } else {
            val segments = decodeListOrEmpty(row[Projects.description], descriptionSerializer)
            if (segments.isEmpty()) emptyList() else listOf(ContentBlock.Paragraph(segments = segments))
        }
        return json.encodeToString(sectionsSerializer, sections)
    }

    /**
     * Backfills columns added by later migrations for databases created before the detail
     * fields existed. Idempotent: only rows with a blank slug or blank sections are touched.
     * Rows whose slug is already set keep it untouched; only their missing sections are filled.
     */
    fun backfillDetailFields() = transaction(db) {
        val seedsByTitle = SeedData.projects.associateBy { it.title }
        val rows = Projects.selectAll()
            .orderBy(Projects.id to SortOrder.ASC)
            .toList()

        val usedSlugs = rows.map { it[Projects.slug] }
            .filter { it.isNotBlank() }
            .toMutableSet()

        fun uniqueSlug(base: String): String {
            if (usedSlugs.add(base)) return base
            var suffix = 2
            while (!usedSlugs.add("$base-$suffix")) suffix++
            return "$base-$suffix"
        }

        for (row in rows) {
            val id = row[Projects.id]
            val slugBlank = row[Projects.slug].isBlank()
            val rawSections = row[Projects.sections]
            val sectionsBlank = rawSections.isBlank() || rawSections.trim() == "[]"
            if (!slugBlank && !sectionsBlank) continue

            val title = row[Projects.title]
            val seed = seedsByTitle[title]
            val now = Instant.now().toString()

            if (slugBlank) {
                val newSlug: String
                val newLongDescription: String
                val newGallery: String
                val newYear: Int?
                val newTags: String

                if (seed != null) {
                    newSlug = uniqueSlug(seed.slug.ifBlank { slugify(title, id) })
                    newLongDescription = json.encodeToString(descriptionSerializer, seed.longDescription)
                    newGallery = json.encodeToString(gallerySerializer, seed.gallery)
                    newYear = seed.year
                    newTags = json.encodeToString(tagsSerializer, seed.tags)
                } else {
                    newSlug = uniqueSlug(slugify(title, id))
                    val rawLong = row[Projects.longDescription]
                    val longDescription = if (rawLong.isBlank() || rawLong.trim() == "[]") {
                        decodeListOrEmpty(row[Projects.description], descriptionSerializer)
                    } else {
                        decodeListOrEmpty(rawLong, descriptionSerializer)
                    }
                    newLongDescription = json.encodeToString(descriptionSerializer, longDescription)
                    newGallery = json.encodeToString(gallerySerializer, decodeListOrEmpty(row[Projects.gallery], gallerySerializer))
                    newYear = row[Projects.year]
                    newTags = json.encodeToString(tagsSerializer, decodeListOrEmpty(row[Projects.tags], tagsSerializer))
                }

                val newSections = if (sectionsBlank) {
                    sectionsJsonFor(row, seed)
                } else {
                    json.encodeToString(sectionsSerializer, decodeListOrEmpty(rawSections, sectionsSerializer))
                }

                Projects.update({ Projects.id eq id }) {
                    it[slug] = newSlug
                    it[longDescription] = newLongDescription
                    it[gallery] = newGallery
                    it[year] = newYear
                    it[tags] = newTags
                    it[sections] = newSections
                    it[updatedAt] = now
                }
            } else {
                Projects.update({ Projects.id eq id }) {
                    it[sections] = sectionsJsonFor(row, seed)
                    it[updatedAt] = now
                }
            }
        }
    }

    /**
     * Backfills missing language colors on databases seeded before colors lived in the
     * language registry. Idempotent: only rows with at least one colorless language whose
     * className is present in [LanguageRegistry] are rewritten. Labels and classNames are
     * preserved; unknown classNames keep a null color.
     */
    fun backfillLanguageColors() = transaction(db) {
        val colorsByClass = LanguageRegistry.entries.associate { it.className to it.color }
        val rows = Projects.selectAll()
            .orderBy(Projects.id to SortOrder.ASC)
            .toList()

        for (row in rows) {
            val languages = decodeListOrEmpty(row[Projects.languages], languagesSerializer)
            var changed = false
            val hydrated = languages.map { language ->
                if (language.color != null) {
                    language
                } else {
                    val color = colorsByClass[language.className]
                    if (color == null) {
                        language
                    } else {
                        changed = true
                        language.copy(color = color)
                    }
                }
            }
            if (!changed) continue

            val id = row[Projects.id]
            val now = Instant.now().toString()
            Projects.update({ Projects.id eq id }) {
                it[Projects.languages] = json.encodeToString(languagesSerializer, hydrated)
                it[updatedAt] = now
            }
        }
    }

    /**
     * Backfills missing project years on databases upgraded from a schema where the year
     * column did not exist yet. Idempotent: only rows with a null year whose title matches
     * a [SeedData.projects] entry with a non-null year are rewritten. Existing non-null
     * years are never overwritten and rows without a matching seed are left untouched.
     */
    fun backfillProjectYears() = transaction(db) {
        val seedsByTitle = SeedData.projects.associateBy { it.title }
        val rows = Projects.selectAll()
            .orderBy(Projects.id to SortOrder.ASC)
            .toList()

        for (row in rows) {
            if (row[Projects.year] != null) continue
            val seedYear = seedsByTitle[row[Projects.title]]?.year ?: continue
            val id = row[Projects.id]
            val now = Instant.now().toString()
            Projects.update({ Projects.id eq id }) {
                it[Projects.year] = seedYear
                it[Projects.updatedAt] = now
            }
        }
    }

    fun reorder(items: List<ReorderItem>): Boolean = transaction(db) {
        if (items.isEmpty()) return@transaction true
        val ids = items.map { it.id }.toSet()
        val existingIds = Projects.selectAll().map { it[Projects.id] }.toSet()
        if (!existingIds.containsAll(ids)) return@transaction false
        val now = Instant.now().toString()
        for (item in items) {
            Projects.update({ Projects.id eq item.id }) {
                it[sortOrder] = item.sortOrder
                it[updatedAt] = now
            }
        }
        true
    }

    fun seedIfEmpty() = transaction(db) {
        if (Projects.selectAll().limit(1).any()) return@transaction
        val now = Instant.now().toString()
        val seed = SeedData.projects
        for ((index, input) in seed.withIndex()) {
            Projects.insert {
                it[title] = input.title
                it[description] = json.encodeToString(descriptionSerializer, input.description)
                it[image] = input.image
                it[imageAlt] = input.imageAlt
                it[languages] = json.encodeToString(languagesSerializer, input.languages)
                it[links] = json.encodeToString(linksSerializer, input.links)
                it[visible] = input.visible
                it[featured] = input.featured
                it[sortOrder] = index + 1
                it[featuredTitle] = normalizeFeaturedTitle(input.featuredTitle)
                it[slug] = input.slug
                it[longDescription] = json.encodeToString(descriptionSerializer, input.longDescription)
                it[gallery] = json.encodeToString(gallerySerializer, input.gallery)
                it[year] = input.year
                it[tags] = json.encodeToString(tagsSerializer, input.tags)
                it[sections] = json.encodeToString(sectionsSerializer, input.sections)
                it[createdAt] = now
                it[updatedAt] = now
            }
        }
    }
}

fun createDatabase(dbPath: String): Database {
    val file = File(dbPath)
    file.parentFile?.mkdirs()
    val database = Database.connect(
        url = "jdbc:sqlite:${file.absolutePath}",
        driver = "org.sqlite.JDBC",
        setupConnection = { connection ->
            connection.createStatement().use { statement ->
                statement.execute("PRAGMA journal_mode=WAL")
                statement.execute("PRAGMA busy_timeout=5000")
            }
        },
    )
    transaction(database) {
        SchemaUtils.create(Projects)
        // Ensure pre-existing databases receive columns added after the initial schema.
        val existingColumns = exec("PRAGMA table_info(projects)") { rs ->
            val columns = mutableSetOf<String>()
            while (rs.next()) {
                columns += rs.getString("name")
            }
            columns
        } ?: emptySet()
        val migrations = listOf(
            "featured_title" to "ALTER TABLE projects ADD COLUMN featured_title TEXT",
            "slug" to "ALTER TABLE projects ADD COLUMN slug TEXT NOT NULL DEFAULT ''",
            "long_description" to "ALTER TABLE projects ADD COLUMN long_description TEXT NOT NULL DEFAULT '[]'",
            "gallery" to "ALTER TABLE projects ADD COLUMN gallery TEXT NOT NULL DEFAULT '[]'",
            "year" to "ALTER TABLE projects ADD COLUMN year INTEGER",
            "tags" to "ALTER TABLE projects ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'",
            "sections" to "ALTER TABLE projects ADD COLUMN sections TEXT DEFAULT '[]'",
        )
        for ((column, sql) in migrations) {
            if (column !in existingColumns) {
                exec(sql)
            }
        }
    }
    val repository = ProjectRepository(database)
    repository.seedIfEmpty()
    repository.backfillDetailFields()
    repository.backfillLanguageColors()
    repository.backfillProjectYears()
    return database
}
