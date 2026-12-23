package wokis.api

import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.content.PartData
import io.ktor.serialization.kotlinx.json.json
import io.ktor.server.application.Application
import io.ktor.server.application.ApplicationCall
import io.ktor.server.application.install
import io.ktor.server.auth.Authentication
import io.ktor.server.auth.authenticate
import io.ktor.server.auth.session
import io.ktor.server.engine.embeddedServer
import io.ktor.server.netty.Netty
import io.ktor.server.plugins.BadRequestException
import io.ktor.server.plugins.contentnegotiation.ContentNegotiation
import io.ktor.server.plugins.statuspages.StatusPages
import io.ktor.server.request.receive
import io.ktor.server.request.receiveMultipart
import io.ktor.server.response.respond
import io.ktor.server.response.respondBytes
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import io.ktor.server.sessions.*
import io.ktor.utils.io.readBuffer
import kotlinx.io.readByteArray
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import java.nio.file.Files
import java.nio.file.Path
import java.security.MessageDigest
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

@Serializable
data class AdminSession(val admin: Boolean = true, val issuedAt: Long = 0L)

@Serializable
data class SessionStatus(val authenticated: Boolean)

private const val MAX_SESSION_AGE_MILLIS = 8 * 60 * 60 * 1000L

internal fun isValidAdminSession(
    session: AdminSession?,
    now: Long = System.currentTimeMillis(),
): Boolean {
    if (session == null) return false
    val age = now - session.issuedAt
    return session.admin && session.issuedAt > 0L && age in 0..MAX_SESSION_AGE_MILLIS
}

data class AppConfig(
    val dbPath: String,
    val adminPassword: String,
    val sessionSecret: String,
    val uploadsDir: String = "./data/uploads",
) {
    companion object {
        fun fromEnv(): AppConfig = AppConfig(
            dbPath = System.getenv("DB_PATH") ?: "./data/projects.db",
            adminPassword = System.getenv("ADMIN_PASSWORD") ?: "",
            sessionSecret = System.getenv("SESSION_SECRET") ?: "",
            uploadsDir = System.getenv("UPLOAD_DIR") ?: "./data/uploads",
        )
    }
}

class LoginRateLimiter(
    private val maxAttempts: Int = 5,
    private val windowMillis: Long = 60_000L,
    private val maxKeys: Int = 10_000,
) {
    private val failures = ConcurrentHashMap<String, MutableList<Long>>()

    @Synchronized
    private fun prune(now: Long) {
        failures.entries.removeAll { (_, list) -> list.none { now - it < windowMillis } }
        if (failures.size > maxKeys) {
            val evict = failures.entries.sortedBy { (_, list) -> list.lastOrNull() ?: Long.MIN_VALUE }
            var excess = failures.size - maxKeys
            for ((key, _) in evict) {
                if (excess <= 0) break
                failures.remove(key)
                excess--
            }
        }
    }

    @Synchronized
    fun isLimited(key: String, now: Long = System.currentTimeMillis()): Boolean {
        prune(now)
        val recent = failures[key]?.filter { now - it < windowMillis } ?: emptyList()
        if (recent.isEmpty()) {
            failures.remove(key)
        } else {
            failures[key] = recent.toMutableList()
        }
        return recent.size >= maxAttempts
    }

    @Synchronized
    fun recordFailure(key: String, now: Long = System.currentTimeMillis()) {
        prune(now)
        val list = failures.getOrPut(key) { mutableListOf() }
        list.removeAll { now - it >= windowMillis }
        list.add(now)
    }

    @Synchronized
    fun reset(key: String) {
        failures.remove(key)
    }
}

private fun sha256(value: String): ByteArray =
    MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))

private fun constantTimeEquals(expected: String, provided: String): Boolean =
    MessageDigest.isEqual(sha256(expected), sha256(provided))

private fun ApplicationCall.clientKey(): String =
    request.headers["X-Real-IP"]?.substringBefore(',')?.trim()?.takeIf { it.isNotEmpty() }
        ?: request.local.remoteHost

private class UploadTooLargeException : RuntimeException()

private class UnsupportedImageTypeException : RuntimeException()

private val UPLOAD_NAME_REGEX = Regex("^[0-9a-fA-F-]{36}\\.(png|jpe?g|webp|gif|avif)$")

private val UPLOAD_CONTENT_TYPES = mapOf(
    "png" to ContentType.parse("image/png"),
    "jpg" to ContentType.parse("image/jpeg"),
    "jpeg" to ContentType.parse("image/jpeg"),
    "webp" to ContentType.parse("image/webp"),
    "gif" to ContentType.parse("image/gif"),
    "avif" to ContentType.parse("image/avif"),
)

private fun matchesAscii(bytes: ByteArray, offset: Int, expected: String): Boolean {
    if (offset < 0 || offset + expected.length > bytes.size) return false
    for (index in expected.indices) {
        if (bytes[offset + index] != expected[index].code.toByte()) return false
    }
    return true
}

private fun hasValidImageSignature(ext: String, bytes: ByteArray): Boolean = when (ext) {
    "png" -> bytes.size >= 8 &&
        bytes[0] == 0x89.toByte() &&
        bytes[1] == 0x50.toByte() &&
        bytes[2] == 0x4E.toByte() &&
        bytes[3] == 0x47.toByte() &&
        bytes[4] == 0x0D.toByte() &&
        bytes[5] == 0x0A.toByte() &&
        bytes[6] == 0x1A.toByte() &&
        bytes[7] == 0x0A.toByte()
    "jpg", "jpeg" -> bytes.size >= 3 &&
        bytes[0] == 0xFF.toByte() &&
        bytes[1] == 0xD8.toByte() &&
        bytes[2] == 0xFF.toByte()
    "gif" -> matchesAscii(bytes, 0, "GIF87a") || matchesAscii(bytes, 0, "GIF89a")
    "webp" -> bytes.size >= 12 && matchesAscii(bytes, 0, "RIFF") && matchesAscii(bytes, 8, "WEBP")
    "avif" -> bytes.size >= 12 &&
        matchesAscii(bytes, 4, "ftyp") &&
        (matchesAscii(bytes, 8, "avif") || matchesAscii(bytes, 8, "avis"))
    else -> false
}

private suspend fun saveUploadedImage(part: PartData.FileItem, uploadsRoot: Path): String {
    val originalName = part.originalFileName.orEmpty()
    val ext = originalName.substringAfterLast('.', "").lowercase(Locale.ROOT)
    if (ext !in ALLOWED_IMAGE_EXT) throw UnsupportedImageTypeException()

    val bytes = part.provider().readBuffer(MAX_UPLOAD_BYTES + 1L).readByteArray()
    if (bytes.size.toLong() > MAX_UPLOAD_BYTES) throw UploadTooLargeException()
    if (!hasValidImageSignature(ext, bytes)) throw UnsupportedImageTypeException()

    val name = "${UUID.randomUUID()}.$ext"
    val target = uploadsRoot.resolve(name).normalize()
    Files.write(target, bytes)
    return "/api/uploads/$name"
}

fun Application.module(config: AppConfig = AppConfig.fromEnv()) {
    require(config.sessionSecret.isNotBlank()) { "SESSION_SECRET must be set and non-blank" }
    val uploadsRoot = Path.of(config.uploadsDir).toAbsolutePath().normalize()
    Files.createDirectories(uploadsRoot)
    val db = createDatabase(config.dbPath)
    val repository = ProjectRepository(db)
    val rateLimiter = LoginRateLimiter()
    val password = config.adminPassword
    val hmacKey = sha256(config.sessionSecret)

    install(ContentNegotiation) {
        json(Json {
            encodeDefaults = true
            ignoreUnknownKeys = true
            classDiscriminator = "type"
        })
    }

    install(StatusPages) {
        exception<UploadTooLargeException> { call, _ ->
            call.respond(HttpStatusCode.PayloadTooLarge, ErrorResponse("upload too large"))
        }
        exception<UnsupportedImageTypeException> { call, _ ->
            call.respond(HttpStatusCode.BadRequest, ErrorResponse("unsupported image type"))
        }
        exception<ValidationException> { call, cause ->
            call.respond(HttpStatusCode.BadRequest, ErrorResponse(cause.message ?: "invalid request"))
        }
        exception<BadRequestException> { call, _ ->
            call.respond(HttpStatusCode.BadRequest, ErrorResponse("invalid request body"))
        }
        exception<SerializationException> { call, _ ->
            call.respond(HttpStatusCode.BadRequest, ErrorResponse("invalid request body"))
        }
        exception<Throwable> { call, cause ->
            call.application.environment.log.error("Unhandled error", cause)
            call.respond(HttpStatusCode.InternalServerError, ErrorResponse("internal server error"))
        }
    }

    install(Sessions) {
        cookie<AdminSession>("wokis_admin") {
            cookie.path = "/"
            cookie.httpOnly = true
            cookie.secure = true
            cookie.extensions["SameSite"] = "Strict"
            cookie.maxAgeInSeconds = 8 * 60 * 60
            transform(SessionTransportTransformerMessageAuthentication(hmacKey))
        }
    }

    install(Authentication) {
        session<AdminSession>("admin-session") {
            validate { session ->
                if (isValidAdminSession(session)) session else null
            }
            challenge { call.respond(HttpStatusCode.Unauthorized, ErrorResponse("unauthorized")) }
        }
    }

    routing {
        get("/health") {
            call.respond(mapOf("status" to "ok"))
        }

        get("/projects") {
            call.respond(repository.listVisible())
        }

        get("/languages") {
            call.respond(LanguageRegistry.entries)
        }

        get("/projects/{slug}") {
            val slug = call.parameters["slug"].orEmpty()
            val project = repository.listVisible().firstOrNull { it.slug == slug }
            if (project == null) {
                call.respond(HttpStatusCode.NotFound, ErrorResponse("project not found"))
            } else {
                call.respond(project)
            }
        }

        get("/uploads/{name}") {
            val name = call.parameters["name"].orEmpty()
            if (!UPLOAD_NAME_REGEX.matches(name)) {
                return@get call.respond(HttpStatusCode.NotFound, ErrorResponse("not found"))
            }
            val target = uploadsRoot.resolve(name).normalize()
            if (!target.startsWith(uploadsRoot) || !Files.isRegularFile(target)) {
                return@get call.respond(HttpStatusCode.NotFound, ErrorResponse("not found"))
            }
            val contentType = UPLOAD_CONTENT_TYPES[name.substringAfterLast('.')]
                ?: return@get call.respond(HttpStatusCode.NotFound, ErrorResponse("not found"))
            call.response.headers.append(HttpHeaders.CacheControl, "public, max-age=31536000, immutable")
            call.response.headers.append("X-Content-Type-Options", "nosniff")
            call.respondBytes(Files.readAllBytes(target), contentType)
        }

        post("/admin/login") {
            val key = call.clientKey()
            if (rateLimiter.isLimited(key)) {
                return@post call.respond(HttpStatusCode.TooManyRequests, ErrorResponse("too many login attempts"))
            }
            val body = call.receive<LoginRequest>()
            if (password.isBlank() || !constantTimeEquals(password, body.password)) {
                rateLimiter.recordFailure(key)
                return@post call.respond(HttpStatusCode.Unauthorized, ErrorResponse("invalid credentials"))
            }
            rateLimiter.reset(key)
            call.sessions.set(AdminSession(admin = true, issuedAt = System.currentTimeMillis()))
            call.respond(HttpStatusCode.OK, mapOf("status" to "ok"))
        }

        post("/admin/logout") {
            call.sessions.clear<AdminSession>()
            call.respond(HttpStatusCode.OK, mapOf("status" to "ok"))
        }

        get("/admin/session") {
            val valid = isValidAdminSession(call.sessions.get<AdminSession>())
            call.respond(HttpStatusCode.OK, SessionStatus(valid))
        }

        authenticate("admin-session") {
            route("/admin/projects") {
                get {
                    call.respond(repository.listAll())
                }
                post {
                    val input = call.receive<ProjectInput>()
                    validateProject(input)
                    if (repository.slugExists(input.slug, null)) {
                        return@post call.respond(HttpStatusCode.BadRequest, ErrorResponse("slug already in use"))
                    }
                    call.respond(HttpStatusCode.Created, repository.create(input))
                }
                put("/{id}") {
                    val id = call.parameters["id"]?.toIntOrNull()
                        ?: return@put call.respond(HttpStatusCode.BadRequest, ErrorResponse("invalid id"))
                    val input = call.receive<ProjectInput>()
                    validateProject(input)
                    if (repository.slugExists(input.slug, id)) {
                        return@put call.respond(HttpStatusCode.BadRequest, ErrorResponse("slug already in use"))
                    }
                    val updated = repository.update(id, input)
                        ?: return@put call.respond(HttpStatusCode.NotFound, ErrorResponse("project not found"))
                    call.respond(HttpStatusCode.OK, updated)
                }
                delete("/{id}") {
                    val id = call.parameters["id"]?.toIntOrNull()
                        ?: return@delete call.respond(HttpStatusCode.BadRequest, ErrorResponse("invalid id"))
                    if (!repository.delete(id)) {
                        return@delete call.respond(HttpStatusCode.NotFound, ErrorResponse("project not found"))
                    }
                    call.respond(HttpStatusCode.NoContent)
                }
                post("/reorder") {
                    val request = call.receive<ReorderRequest>()
                    val order = request.order
                    val ids = order.map { it.id }
                    val valid = order.isNotEmpty() &&
                        ids.size == ids.toSet().size &&
                        order.none { it.sortOrder < 0 } &&
                        order.size == repository.listAll().size
                    if (!valid) {
                        return@post call.respond(
                            HttpStatusCode.BadRequest,
                            ErrorResponse("invalid reorder payload"),
                        )
                    }
                    if (!repository.reorder(order)) {
                        return@post call.respond(HttpStatusCode.NotFound, ErrorResponse("project not found"))
                    }
                    call.respond(HttpStatusCode.OK, mapOf("status" to "ok"))
                }
            }

            route("/admin/uploads") {
                post {
                    val multipart = call.receiveMultipart()
                    var savedPath: String? = null
                    while (true) {
                        val part = multipart.readPart() ?: break
                        try {
                            if (part is PartData.FileItem && part.name == "file" && savedPath == null) {
                                savedPath = saveUploadedImage(part, uploadsRoot)
                            }
                        } finally {
                            part.release()
                        }
                    }
                    val path = savedPath
                    if (path == null) {
                        call.respond(HttpStatusCode.BadRequest, ErrorResponse("file is required"))
                    } else {
                        call.respond(HttpStatusCode.Created, UploadResponse(path))
                    }
                }
                delete("/{name}") {
                    val name = call.parameters["name"].orEmpty()
                    if (!UPLOAD_NAME_REGEX.matches(name)) {
                        return@delete call.respond(HttpStatusCode.NotFound, ErrorResponse("upload not found"))
                    }
                    val target = uploadsRoot.resolve(name).normalize()
                    if (!target.startsWith(uploadsRoot) || !Files.isRegularFile(target)) {
                        return@delete call.respond(HttpStatusCode.NotFound, ErrorResponse("upload not found"))
                    }
                    if (Files.deleteIfExists(target)) {
                        call.respond(HttpStatusCode.NoContent)
                    } else {
                        call.respond(HttpStatusCode.NotFound, ErrorResponse("upload not found"))
                    }
                }
            }
        }
    }
}

fun main() {
    val port = System.getenv("PORT")?.toIntOrNull() ?: 8080
    embeddedServer(Netty, port = port, host = "0.0.0.0", module = { module(AppConfig.fromEnv()) })
        .start(wait = true)
}
