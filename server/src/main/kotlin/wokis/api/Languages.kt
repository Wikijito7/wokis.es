package wokis.api

/**
 * Single source of truth for the languages a project can list.
 *
 * Add a new language by appending an entry here; no validation rule changes are needed.
 * Colors are stored as data and applied inline by the frontend because `stylesheet.css`
 * is kept verbatim (its five `.dot` rules remain as a fallback for the original languages).
 */
object LanguageRegistry {
    val entries: List<Language> = listOf(
        Language("Kotlin", "kotlin", "#A97BFF"),
        Language("TypeScript", "typescript", "#3178c6"),
        Language("Java", "java", "#b07219"),
        Language("Python", "python", "#306998"),
        Language("JavaScript", "javascript", "#f1e05a"),
        Language("SASS", "sass", "#c6538c"),
        Language("C++", "cpp", "#f34b7d"),
    )
}
