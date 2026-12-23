package wokis.api

import wokis.api.DescriptionSegment.Link as SegLink
import wokis.api.DescriptionSegment.Text as SegText

object SeedData {
    private val github = "Github repository"

    val projects: List<ProjectInput> = listOf(
        ProjectInput(
            title = "Project Finance",
            description = listOf(
                SegText("Project Finance is an Android App that let's you keep track of your deposits and expenses each month."),
            ),
            image = "/img/projectfinance.png",
            imageAlt = "logo project finance",
            languages = listOf(Language("Kotlin", "kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/ProjectFinance-Android")),
            visible = true,
            featured = true,
        ),
        ProjectInput(
            title = "Project Finance Server",
            description = listOf(
                SegText("Project Finance Server is the back-end server for the Android App. This server is made with Ktor."),
            ),
            image = "/img/projectfinance.png",
            imageAlt = "logo project finance",
            languages = listOf(Language("Kotlin", "kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/ProjectFinance-Server")),
            visible = true,
            featured = true,
        ),
        ProjectInput(
            title = "ProjectAlpha",
            description = listOf(
                SegText("ProjectAlpha was a Minecraft server co-developed with "),
                SegLink("Cadox", "https://cadox8.es"),
                SegText(". We developed every plugin that it had from scratch, doing it in Java. Also, we deployed it on our dedicated server and we managed it."),
            ),
            image = "/img/pa.png",
            imageAlt = "logo projectalpha",
            languages = listOf(Language("Java", "java")),
            links = listOf(Link(github, "https://github.com/cadox8/PA")),
            visible = true,
            featured = true,
        ),
        ProjectInput(
            title = "CardsCardsCards",
            description = listOf(
                SegText("CardsCardsCards was a cards game based on YuGiOh cards with funny pictures from Spain co-developed with "),
                SegLink("Cadox", "https://cadox8.es"),
                SegText(". The game was developed in Java and it had both a Client and a Server module."),
            ),
            image = "/img/ccc.png",
            imageAlt = "logo cardscardscards",
            languages = listOf(Language("Java", "java")),
            links = listOf(Link("Game's page", "https://wikijito7.github.io/CardsCardsCards/")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "Anytime",
            description = listOf(
                SegText("Anytime is a web app that allows you to follow your job shifts. It simulates a clock in and clock out system of a real job. As a user, you can edit your profile and clock in/out. As an admin, you can edit the shifts of the users."),
            ),
            image = "/img/anytime.png",
            imageAlt = "logo anytime",
            languages = listOf(
                Language("Javascript", "javascript"),
                Language("Kotlin", "kotlin"),
                Language("SASS", "sass"),
            ),
            links = listOf(Link(github, "https://github.com/Wikijito7/anytime")),
            visible = true,
            featured = true,
        ),
        ProjectInput(
            title = "ECIBot",
            description = listOf(
                SegText("ECIBot is a custom Discord bot. It has a lot of commands and features, such as a music player, Dalle support, GPT3 support, etc. ECIBot can be used in any Discord server."),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(Language("Python", "python")),
            links = listOf(Link(github, "https://github.com/Wikijito7/ECIBot")),
            visible = true,
            featured = true,
        ),
        ProjectInput(
            title = "Keepit",
            description = listOf(
                SegText("Keepit is a note program. It's that simple. It was developed as a final project for my development degree. You can create, view, delete and search notes by title, category or label."),
            ),
            image = "/img/keepit.png",
            imageAlt = "logo keepit",
            languages = listOf(Language("Python", "python")),
            links = listOf(Link(github, "https://github.com/Wikijito7/keepit")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "Spanish Card Game",
            description = listOf(
                SegText("Spanish Card Game is a project written in Python based on the \"Mona\" Spanish card game. It supports up to 10 players and uses the Pygame library for a better graphical interface. The game is infinite and always has a winner."),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(Language("Python", "python")),
            links = listOf(Link(github, "https://github.com/Wikijito7/cards")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "LifeProject",
            description = listOf(
                SegText("LifeProject was a Java-based game focused on survival and city management, where you acted as the \"god\" of a civilization, managing resources like food, water, wood, and stone. The goal was to make it challenging for the civilization to grow, with enemies and random events adding difficulty. The project is currently paused and reached the \"0.8-indev\" version."),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(Language("Java", "java")),
            links = emptyList(),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "SpaceDroid",
            description = listOf(
                SegText("SpaceDroid is a retro-inspired game where you destroy enemy ships and collect power-ups to increase your score. The game is made with Java."),
            ),
            image = "/img/logospacedroid.png",
            imageAlt = "logo spacedroid",
            languages = listOf(Language("Java", "java")),
            links = listOf(Link(github, "https://github.com/Wikijito7/spacedroid")),
            visible = true,
            featured = false,
        ),
    )
}
