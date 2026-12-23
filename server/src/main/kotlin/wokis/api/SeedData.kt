package wokis.api

import wokis.api.ContentBlock.Heading as BlockHeading
import wokis.api.ContentBlock.Image as BlockImage
import wokis.api.ContentBlock.Paragraph as BlockParagraph
import wokis.api.ContentBlock.Quote as BlockQuote
import wokis.api.DescriptionSegment.Link as SegLink
import wokis.api.DescriptionSegment.Text as SegText

object SeedData {
    private val github = "Github repository"

    val projects: List<ProjectInput> = listOf(
        ProjectInput(
            title = "Project Finance",
            slug = "project-finance",
            description = listOf(
                SegText("Project Finance is an Android App that let's you keep track of your deposits and expenses each month."),
            ),
            longDescription = listOf(
                SegText("Project Finance is an Android application for tracking personal finances month by month, built in Kotlin."),
                SegText(" Each month you log the money coming in as deposits and the money going out as expenses, keeping a clear record of your balance over time."),
                SegLink("The Android source code is available on GitHub.", "https://github.com/Wikijito7/ProjectFinance-Android"),
            ),
            gallery = listOf(
                GalleryImage("/img/projectfinance.png", "Project Finance logo"),
            ),
            year = 2021,
            tags = listOf("kotlin", "android", "finance"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Project Finance is an Android app that lets you keep track of your deposits and expenses each month. It targets people who want a lightweight, on-the-go record of their personal cash flow."),
                    ),
                ),
                BlockImage("/img/projectfinance.png", "Project Finance logo", "Project Finance Android app"),
                BlockParagraph(
                    listOf(
                        SegText("The app is written in Kotlin, the same language used by its "),
                        SegLink("Ktor back-end server", "https://github.com/Wikijito7/ProjectFinance-Server"),
                        SegText("."),
                    ),
                ),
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
            slug = "project-finance-server",
            description = listOf(
                SegText("Project Finance Server is the back-end server for the Android App. This server is made with Ktor."),
            ),
            longDescription = listOf(
                SegText("Project Finance Server is the Ktor back-end that powers the Project Finance Android app."),
                SegText(" It handles the API requests the mobile client makes to store and retrieve deposits and expenses month by month."),
                SegLink("The server source code is published on GitHub.", "https://github.com/Wikijito7/ProjectFinance-Server"),
            ),
            gallery = listOf(
                GalleryImage("/img/projectfinance.png", "Project Finance logo"),
                GalleryImage("/img/icon-512.png", "Project Finance server icon"),
            ),
            year = 2021,
            tags = listOf("kotlin", "ktor", "backend"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Project Finance Server is the back-end for the Android app. It is built with Ktor, JetBrains' Kotlin framework for asynchronous servers and clients, and serves the endpoints the app uses to synchronise financial records."),
                    ),
                ),
                BlockImage("/img/projectfinance.png", "Project Finance logo", "Shared logo for the Project Finance app and server"),
                BlockParagraph(
                    listOf(
                        SegText("The Android client lives in its own repository: "),
                        SegLink("ProjectFinance-Android", "https://github.com/Wikijito7/ProjectFinance-Android"),
                        SegText("."),
                    ),
                ),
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
            slug = "project-alpha",
            description = listOf(
                SegText("ProjectAlpha was a Minecraft server co-developed with "),
                SegLink("Cadox", "https://cadox8.es"),
                SegText(". We developed every plugin that it had from scratch, doing it in Java. Also, we deployed it on our dedicated server and we managed it."),
            ),
            longDescription = listOf(
                SegText("ProjectAlpha was a Minecraft server built together with "),
                SegLink("Cadox", "https://cadox8.es"),
                SegText(", for which we wrote every plugin from scratch in Java and deployed and operated on our own dedicated server."),
            ),
            gallery = listOf(
                GalleryImage("/img/pa.png", "ProjectAlpha logo"),
            ),
            year = 2020,
            tags = listOf("java", "minecraft", "plugins"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("ProjectAlpha was a Minecraft server co-developed with "),
                        SegLink("Cadox", "https://cadox8.es"),
                        SegText(". Every plugin the server ran was developed from scratch in Java."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("Every plugin the server ran was developed from scratch in Java. Beyond the code, we deployed the server on our own dedicated machine and took care of its day-to-day operation and management."),
                    ),
                ),
                BlockImage("/img/pa.png", "ProjectAlpha logo", "ProjectAlpha Minecraft server"),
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
            slug = "cardscardscards",
            description = listOf(
                SegText("CardsCardsCards was a cards game based on YuGiOh cards with funny pictures from Spain co-developed with "),
                SegLink("Cadox", "https://cadox8.es"),
                SegText(". The game was developed in Java and it had both a Client and a Server module."),
            ),
            longDescription = listOf(
                SegText("CardsCardsCards was a card game based on Yu-Gi-Oh! cards, played with funny pictures from Spain and co-developed with "),
                SegLink("Cadox", "https://cadox8.es"),
                SegText(". It was written in Java as two modules: a Client and a Server."),
            ),
            gallery = listOf(
                GalleryImage("/img/ccc.png", "CardsCardsCards logo"),
            ),
            year = 2019,
            tags = listOf("java", "game", "multiplayer"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("CardsCardsCards is a cards game inspired by Yu-Gi-Oh! and filled with humorous Spanish imagery, co-developed with "),
                        SegLink("Cadox", "https://cadox8.es"),
                        SegText("."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("The project was built in Java and split into both a Client and a Server module, allowing players to connect to a shared game server. More about the game is available on its "),
                        SegLink("project page", "https://wikijito7.github.io/CardsCardsCards/"),
                        SegText("."),
                    ),
                ),
                BlockImage("/img/ccc.png", "CardsCardsCards logo", "CardsCardsCards game logo"),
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
            slug = "anytime",
            description = listOf(
                SegText("Anytime is a web app that allows you to follow your job shifts. It simulates a clock in and clock out system of a real job. As a user, you can edit your profile and clock in/out. As an admin, you can edit the shifts of the users."),
            ),
            longDescription = listOf(
                SegText("Anytime is a web application that replicates a real workplace clock-in and clock-out system so you can follow your job shifts."),
                SegText(" Regular users can edit their profile and clock in or out, while administrators can edit the shifts of every user."),
                SegLink("The source code is available on GitHub.", "https://github.com/Wikijito7/anytime"),
            ),
            gallery = listOf(
                GalleryImage("/img/anytime.png", "Anytime logo"),
            ),
            year = 2022,
            tags = listOf("javascript", "kotlin", "sass"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Anytime simulates the clock in and clock out system of a real job, letting workers follow their shifts from a web browser."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("As a user you can edit your profile and clock in or out; as an admin you can edit the shifts of all users."),
                    ),
                ),
                BlockImage("/img/anytime.png", "Anytime logo", "Anytime web app"),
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
            slug = "ecibot",
            description = listOf(
                SegText("ECIBot is a custom Discord bot. It has a lot of commands and features, such as a music player, Dalle support, GPT3 support, etc. ECIBot can be used in any Discord server."),
            ),
            longDescription = listOf(
                SegText("ECIBot is a custom Discord bot written in Python with a large set of commands and features, including a music player, DALL-E image generation and GPT-3 support."),
                SegText(" It is designed so it can be invited to any Discord server."),
                SegLink("The bot's code is on GitHub.", "https://github.com/Wikijito7/ECIBot"),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "ECIBot icon"),
                GalleryImage("/img/icon-512.png", "ECIBot larger icon"),
            ),
            year = 2023,
            tags = listOf("python", "discord", "bot"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("ECIBot is a custom Discord bot with a wide range of commands and features, such as a music player, DALL-E support and GPT-3 support, and it can be used in any Discord server."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "ECIBot icon", "ECIBot Discord bot"),
                BlockQuote("A custom Discord bot that can be used in any server.", "ECIBot project"),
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
            slug = "keepit",
            description = listOf(
                SegText("Keepit is a note program. It's that simple. It was developed as a final project for my development degree. You can create, view, delete and search notes by title, category or label."),
            ),
            longDescription = listOf(
                SegText("Keepit is a note-taking program developed in Python as the final project for a development degree."),
                SegText(" You can create, view, delete and search notes by title, category or label."),
                SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/keepit"),
            ),
            gallery = listOf(
                GalleryImage("/img/keepit.png", "Keepit logo"),
            ),
            year = 2021,
            tags = listOf("python", "notes", "desktop"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Keepit is a straightforward note program built as a final degree project, focused on creating, viewing and deleting notes."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("Notes can be searched by title, category or label, making it easy to find a specific entry."),
                    ),
                ),
                BlockImage("/img/keepit.png", "Keepit logo", "Keepit note program"),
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
            slug = "spanish-card-game",
            description = listOf(
                SegText("Spanish Card Game is a project written in Python based on the \"Mona\" Spanish card game. It supports up to 10 players and uses the Pygame library for a better graphical interface. The game is infinite and always has a winner."),
            ),
            longDescription = listOf(
                SegText("Spanish Card Game is a Python implementation of the Spanish \"Mona\" card game, using the Pygame library for its graphical interface."),
                SegText(" It supports up to 10 players, the game is infinite and it always produces a winner."),
                SegLink("The code is available on GitHub.", "https://github.com/Wikijito7/cards"),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "Spanish Card Game icon"),
                GalleryImage("/img/icon-512.png", "Spanish Card Game larger icon"),
            ),
            year = 2020,
            tags = listOf("python", "pygame", "game"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Spanish Card Game is written in Python and based on the \"Mona\" Spanish card game, with a graphical interface built using the Pygame library."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("The game supports up to 10 players, runs infinitely and always has a winner."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "Spanish Card Game icon", "Spanish Card Game"),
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
            slug = "lifeproject",
            description = listOf(
                SegText("LifeProject was a Java-based game focused on survival and city management, where you acted as the \"god\" of a civilization, managing resources like food, water, wood, and stone. The goal was to make it challenging for the civilization to grow, with enemies and random events adding difficulty. The project is currently paused and reached the \"0.8-indev\" version."),
            ),
            longDescription = listOf(
                SegText("LifeProject was a Java-based survival and city-management game in which you acted as the \"god\" of a civilization, managing resources like food, water, wood and stone."),
                SegText(" Enemies and random events made it harder for the civilization to grow. Development is currently paused at the \"0.8-indev\" version."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "LifeProject icon"),
                GalleryImage("/img/icon-512.png", "LifeProject larger icon"),
            ),
            year = 2020,
            tags = listOf("java", "game", "survival"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("LifeProject was a Java-based game focused on survival and city management, where the player acts as the \"god\" of a civilization."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("Food, water, wood and stone must be managed carefully while enemies and random events make it harder for the civilization to grow."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "LifeProject icon", "LifeProject game"),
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
            slug = "spacedroid",
            description = listOf(
                SegText("SpaceDroid is a retro-inspired game where you destroy enemy ships and collect power-ups to increase your score. The game is made with Java."),
            ),
            longDescription = listOf(
                SegText("SpaceDroid is a retro-inspired arcade game written in Java, where you destroy enemy ships and collect power-ups to raise your score."),
                SegLink("The source code is available on GitHub.", "https://github.com/Wikijito7/spacedroid"),
            ),
            gallery = listOf(
                GalleryImage("/img/logospacedroid.png", "SpaceDroid logo"),
            ),
            year = 2021,
            tags = listOf("java", "game", "retro"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("SpaceDroid is a retro-inspired game made with Java. You destroy enemy ships and collect power-ups to increase your score."),
                    ),
                ),
                BlockParagraph(
                    listOf(
                        SegText("Destroying enemy ships and picking up power-ups both contribute to your score as you play."),
                    ),
                ),
                BlockImage("/img/logospacedroid.png", "SpaceDroid logo", "SpaceDroid retro game"),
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
