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
sealed class ContentBlock {
    @Serializable
    @SerialName("heading")
    data class Heading(val text: String) : ContentBlock()

    @Serializable
    @SerialName("paragraph")
    data class Paragraph(val segments: List<DescriptionSegment>) : ContentBlock()

    @Serializable
    @SerialName("image")
    data class Image(val image: String, val alt: String = "", val caption: String = "") : ContentBlock()

    @Serializable
    @SerialName("quote")
    data class Quote(val text: String, val attribution: String = "") : ContentBlock()
}

@Serializable
data class Language(val label: String, val className: String, val color: String? = null)

@Serializable
data class Link(val label: String, val href: String)

@Serializable
data class GalleryImage(val image: String, val alt: String = "")

@Serializable
data class UploadResponse(val path: String)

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
    val slug: String = "",
    val longDescription: List<DescriptionSegment> = emptyList(),
    val gallery: List<GalleryImage> = emptyList(),
    val year: Int? = null,
    val tags: List<String> = emptyList(),
    val sections: List<ContentBlock> = emptyList(),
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
    val slug: String = "",
    val longDescription: List<DescriptionSegment> = emptyList(),
    val gallery: List<GalleryImage> = emptyList(),
    val year: Int? = null,
    val tags: List<String> = emptyList(),
    val sections: List<ContentBlock> = emptyList(),
)

@Serializable
data class ReorderItem(val id: Int, val sortOrder: Int)

@Serializable
data class ReorderRequest(val order: List<ReorderItem>)

@Serializable
data class LoginRequest(val password: String)

@Serializable
data class ErrorResponse(val error: String)

class ValidationException(message: String) : RuntimeException(message)

private val SAFE_HREF = Regex("^(https?://|mailto:)(.*)$", RegexOption.IGNORE_CASE)

val LANGUAGE_CLASS_REGEX = Regex("^[a-z0-9-]+$")
val HEX_COLOR_REGEX = Regex("^#[0-9a-fA-F]{6}$")
val SLUG_REGEX = Regex("^[a-z0-9-]+$")
val ALLOWED_IMAGE_EXT = setOf("png", "jpg", "jpeg", "webp", "gif", "avif")
const val MAX_UPLOAD_BYTES = 5 * 1024 * 1024L
const val MAX_CONTENT_BLOCKS = 50
const val MAX_BLOCK_TEXT = 2000
val SAFE_IMAGE_PATH = Regex("^(/img/[A-Za-z0-9._-]+|/api/uploads/[0-9a-fA-F-]{36}\\.(png|jpe?g|webp|gif|avif))$")

private fun isSafeHref(href: String): Boolean {
    val match = SAFE_HREF.matchEntire(href) ?: return false
    return match.groupValues[2].isNotBlank()
}

fun validateProject(input: ProjectInput) {
    fun validateSegments(segments: List<DescriptionSegment>) {
        segments.forEach { segment ->
            when (segment) {
                is DescriptionSegment.Text ->
                    if (segment.text.isBlank()) throw ValidationException("description text must not be blank")
                is DescriptionSegment.Link -> {
                    if (segment.label.isBlank()) throw ValidationException("link label must not be blank")
                    if (!isSafeHref(segment.href)) throw ValidationException("link href must use http, https or mailto")
                }
            }
        }
    }

    if (input.title.isBlank()) throw ValidationException("title must not be blank")
    if (input.image.isBlank()) throw ValidationException("image must not be blank")
    if (!SAFE_IMAGE_PATH.matches(input.image)) {
        throw ValidationException("image must be a safe image path")
    }
    if (input.description.isEmpty()) throw ValidationException("description must not be empty")
    validateSegments(input.description)

    if (input.slug.isBlank()) throw ValidationException("slug must not be blank")
    if (!SLUG_REGEX.matches(input.slug)) {
        throw ValidationException("slug must match ${SLUG_REGEX.pattern}")
    }
    validateSegments(input.longDescription)

    input.gallery.forEach { entry ->
        if (!SAFE_IMAGE_PATH.matches(entry.image)) {
            throw ValidationException("gallery image must be a safe image path")
        }
    }

    input.year?.let { year ->
        if (year !in 1900..2100) throw ValidationException("year must be between 1900 and 2100")
    }

    val seenTags = HashSet<String>()
    input.tags.forEach { tag ->
        if (tag.isBlank()) throw ValidationException("tag must not be blank")
        if (!seenTags.add(tag)) throw ValidationException("tags must be unique")
    }

    input.languages.forEach { language ->
        if (language.label.isBlank()) throw ValidationException("language label must not be blank")
        if (!LANGUAGE_CLASS_REGEX.matches(language.className)) {
            throw ValidationException("language className must match ${LANGUAGE_CLASS_REGEX.pattern}")
        }
        language.color?.let { color ->
            if (!HEX_COLOR_REGEX.matches(color)) {
                throw ValidationException("language color must match ${HEX_COLOR_REGEX.pattern}")
            }
        }
    }

    input.links.forEach { link ->
        if (link.label.isBlank()) throw ValidationException("link label must not be blank")
        if (!isSafeHref(link.href)) {
            throw ValidationException("link href must use http, https or mailto")
        }
    }

    if (input.sections.size > MAX_CONTENT_BLOCKS) {
        throw ValidationException("sections must contain at most $MAX_CONTENT_BLOCKS blocks")
    }

    input.sections.forEach { block ->
        when (block) {
            is ContentBlock.Heading -> {
                if (block.text.isBlank()) throw ValidationException("heading text must not be blank")
                if (block.text.length > MAX_BLOCK_TEXT) {
                    throw ValidationException("heading text must be at most $MAX_BLOCK_TEXT characters")
                }
            }
            is ContentBlock.Paragraph -> {
                if (block.segments.isEmpty()) {
                    throw ValidationException("paragraph must contain at least one segment")
                }
                validateSegments(block.segments)
            }
            is ContentBlock.Image -> {
                if (!SAFE_IMAGE_PATH.matches(block.image)) {
                    throw ValidationException("section image must be a safe image path")
                }
                if (block.caption.isNotBlank() && block.caption.length > MAX_BLOCK_TEXT) {
                    throw ValidationException("image caption must be at most $MAX_BLOCK_TEXT characters")
                }
            }
            is ContentBlock.Quote -> {
                if (block.text.isBlank()) throw ValidationException("quote text must not be blank")
                if (block.text.length > MAX_BLOCK_TEXT) {
                    throw ValidationException("quote text must be at most $MAX_BLOCK_TEXT characters")
                }
                if (block.attribution.length > MAX_BLOCK_TEXT) {
                    throw ValidationException("quote attribution must be at most $MAX_BLOCK_TEXT characters")
                }
            }
        }
    }
}
