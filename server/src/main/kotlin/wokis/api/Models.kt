package wokis.api

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
sealed class DescriptionSegment {
    @Serializable
    @SerialName("text")
    data class Text(val text: String) : DescriptionSegment()

    @Serializable
    @SerialName("link")
    data class Link(val label: String, val href: String) : DescriptionSegment()
}

@Serializable
data class Language(val label: String, val className: String)

@Serializable
data class Link(val label: String, val href: String)

@Serializable
data class Project(
    val id: Int,
    val title: String,
    val description: List<DescriptionSegment>,
    val image: String,
    val imageAlt: String,
    val languages: List<Language>,
    val links: List<Link>,
    val visible: Boolean,
    val featured: Boolean,
    val sortOrder: Int,
    val featuredTitle: String? = null,
)

@Serializable
data class ProjectInput(
    val title: String,
    val description: List<DescriptionSegment> = emptyList(),
    val image: String,
    val imageAlt: String = "",
    val languages: List<Language> = emptyList(),
    val links: List<Link> = emptyList(),
    val visible: Boolean = true,
    val featured: Boolean = false,
    val sortOrder: Int = 0,
    val featuredTitle: String? = null,
)

@Serializable
data class LoginRequest(val password: String)

@Serializable
data class ErrorResponse(val error: String)

class ValidationException(message: String) : RuntimeException(message)

private val ALLOWED_CLASSES = setOf("java", "python", "kotlin", "javascript", "sass")
private val SAFE_HREF = Regex("^(https?://|mailto:)(.*)$", RegexOption.IGNORE_CASE)

private fun isSafeHref(href: String): Boolean {
    val match = SAFE_HREF.matchEntire(href) ?: return false
    return match.groupValues[2].isNotBlank()
}

fun validateProject(input: ProjectInput) {
    if (input.title.isBlank()) throw ValidationException("title must not be blank")
    if (input.image.isBlank()) throw ValidationException("image must not be blank")
    if (input.description.isEmpty()) throw ValidationException("description must not be empty")

    input.description.forEach { segment ->
        when (segment) {
            is DescriptionSegment.Text ->
                if (segment.text.isBlank()) throw ValidationException("description text must not be blank")
            is DescriptionSegment.Link -> {
                if (segment.label.isBlank()) throw ValidationException("link label must not be blank")
                if (!isSafeHref(segment.href)) throw ValidationException("link href must use http, https or mailto")
            }
        }
    }

    input.languages.forEach { language ->
        if (language.label.isBlank()) throw ValidationException("language label must not be blank")
        if (language.className !in ALLOWED_CLASSES) {
            throw ValidationException("language className must be one of ${ALLOWED_CLASSES.joinToString(", ")}")
        }
    }

    input.links.forEach { link ->
        if (link.label.isBlank()) throw ValidationException("link label must not be blank")
        if (!isSafeHref(link.href)) {
            throw ValidationException("link href must use http, https or mailto")
        }
    }
}
