package wokis.api

import kotlinx.serialization.json.Json
import kotlinx.serialization.builtins.ListSerializer
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.eq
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

    fun delete(id: Int): Boolean = transaction(db) {
        Projects.deleteWhere { Projects.id eq id } > 0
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
        // Ensure pre-existing databases receive the nullable featured_title column.
        val hasFeaturedTitle = exec("PRAGMA table_info(projects)") { rs ->
            var found = false
            while (rs.next()) {
                if (rs.getString("name") == "featured_title") found = true
            }
            found
        } ?: false
        if (!hasFeaturedTitle) {
            exec("ALTER TABLE projects ADD COLUMN featured_title TEXT")
        }
    }
    ProjectRepository(database).seedIfEmpty()
    return database
}
