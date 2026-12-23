package wokis.api

import io.ktor.http.HttpStatusCode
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
import io.ktor.server.response.respond
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import io.ktor.server.sessions.*
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import java.security.MessageDigest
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
) {
    companion object {
        fun fromEnv(): AppConfig = AppConfig(
            dbPath = System.getenv("DB_PATH") ?: "./data/projects.db",
            adminPassword = System.getenv("ADMIN_PASSWORD") ?: "",
            sessionSecret = System.getenv("SESSION_SECRET") ?: "",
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

fun Application.module(config: AppConfig = AppConfig.fromEnv()) {
    require(config.sessionSecret.isNotBlank()) { "SESSION_SECRET must be set and non-blank" }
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
                    call.respond(HttpStatusCode.Created, repository.create(input))
                }
                put("/{id}") {
                    val id = call.parameters["id"]?.toIntOrNull()
                        ?: return@put call.respond(HttpStatusCode.BadRequest, ErrorResponse("invalid id"))
                    val input = call.receive<ProjectInput>()
                    validateProject(input)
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
            }
        }
    }
}

fun main() {
    val port = System.getenv("PORT")?.toIntOrNull() ?: 8080
    embeddedServer(Netty, port = port, host = "0.0.0.0", module = { module(AppConfig.fromEnv()) })
        .start(wait = true)
}
