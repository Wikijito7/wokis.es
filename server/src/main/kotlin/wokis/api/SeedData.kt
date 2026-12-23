package wokis.api

import wokis.api.ContentBlock.Heading as BlockHeading
import wokis.api.ContentBlock.Image as BlockImage
import wokis.api.ContentBlock.Paragraph as BlockParagraph
import wokis.api.ContentBlock.Quote as BlockQuote
import wokis.api.DescriptionSegment.Link as SegLink
import wokis.api.DescriptionSegment.Text as SegText

object SeedData {
    private val github = "Github repository"

    private fun lang(className: String): Language = LanguageRegistry.entries.single { it.className == className }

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
            year = 2022,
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
            languages = listOf(lang("kotlin")),
            links = listOf(
                Link(github, "https://github.com/Wikijito7/ProjectFinance-Android"),
                Link("Google Play", "https://play.google.com/store/apps/details?id=es.wokis.projectfinance"),
            ),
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
            year = 2022,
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
            languages = listOf(lang("kotlin")),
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
            year = 2015,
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
            languages = listOf(lang("java")),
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
            year = 2018,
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
            languages = listOf(lang("java")),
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
            year = 2020,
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
                lang("javascript"),
                lang("kotlin"),
                lang("sass"),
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
            year = 2021,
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
            languages = listOf(lang("python")),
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
            year = 2020,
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
            languages = listOf(lang("python")),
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
            languages = listOf(lang("python")),
            links = listOf(Link(github, "https://github.com/Wikijito7/cards")),
            visible = false,
            featured = false,
        ),
        ProjectInput(
            title = "LifeProject",
            slug = "lifeproject",
            description = listOf(
                SegText("LifeProject was a Java-based game focused on survival and city management, where you acted as the \"god\" of a civilization, managing resources like food, water, wood, and stone. The goal was to make it challenging for the civilization to grow, with enemies and random events adding difficulty. The project is currently paused and reached the \"0.6\" version."),
            ),
            longDescription = listOf(
                SegText("LifeProject was a Java-based survival and city-management game in which you acted as the \"god\" of a civilization, managing resources like food, water, wood and stone."),
                SegText(" Enemies and random events made it harder for the civilization to grow. Development is currently paused at the \"0.6\" version."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "LifeProject icon"),
                GalleryImage("/img/icon-512.png", "LifeProject larger icon"),
            ),
            year = 2017,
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
            languages = listOf(lang("java")),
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
            year = 2019,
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
            languages = listOf(lang("java")),
            links = listOf(Link(github, "https://github.com/Wikijito7/spacedroid")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "Model Usage",
            slug = "opencode-model-usage",
            description = listOf(
                SegText("Model Usage is an OpenCode plugin that tracks model usage, token consumption and costs across sessions."),
            ),
            longDescription = listOf(
                SegText("Model Usage tracks token consumption and costs for each model across OpenCode sessions, with one layout that serves both OpenCode v2 and the deprecated v1."),
                SegText(" It provides the /model-usage command (Ctrl+Shift+U) for per-model month, week and day breakdowns with export, and /analyze (Ctrl+Shift+A) for session Context, Per-Tool, System, Tool Defs and Models tabs."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2026,
            tags = listOf("opencode", "typescript", "plugin", "usage"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Model Usage is an OpenCode plugin that tracks model usage, token consumption and costs across sessions. It is written in TypeScript using the OpenCode plugin host API and SQLite caches."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "Model Usage"),
                BlockParagraph(
                    listOf(
                        SegText("It offers /model-usage (Ctrl+Shift+U) with per-model month, week and day breakdowns and export, and /analyze (Ctrl+Shift+A) with session Context, Per-Tool, System, Tool Defs and Models tabs. Runtime data lives in ~/.cache/opencode/model-usage/. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/opencode-model-usage"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("typescript")),
            links = listOf(Link(github, "https://github.com/Wikijito7/opencode-model-usage")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "opencode-wlib",
            slug = "opencode-wlib",
            description = listOf(
                SegText("opencode-wlib, or Wokis Lib, is a shared middle-man library for Wokis OpenCode plugins such as persona-injector and model-usage."),
            ),
            longDescription = listOf(
                SegText("Wokis Lib is a shared middle-man library for Wokis OpenCode plugins such as persona-injector and model-usage, distributed as a git submodule rather than an npm dependency."),
                SegText(" It exposes the WlibHost contract with createV2Host as the supported host and createV1Host as deprecated, plus modules for system-prompt snapshot sidecar, clipboard, scroll, keys, theme, log, reload, command, dialog, instance, export and help."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2026,
            tags = listOf("opencode", "typescript", "library", "plugin"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("opencode-wlib, known as Wokis Lib, is a shared middle-man library for Wokis OpenCode plugins including persona-injector and model-usage. It is distributed as a git submodule and adds no npm dependency."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "opencode-wlib"),
                BlockParagraph(
                    listOf(
                        SegText("It is written in TypeScript and tested with Bun tests. The WlibHost contract has createV2Host as the supported host and createV1Host as deprecated, and the library includes modules for system-prompt snapshot sidecar, clipboard, scroll, keys, theme, log, reload, command, dialog, instance, export and help. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/opencode-wlib"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("typescript")),
            links = listOf(Link(github, "https://github.com/Wikijito7/opencode-wlib")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "OpenCode Notifications",
            slug = "opencode-notification",
            description = listOf(
                SegText("OpenCode Notifications is a terminal notification plugin for OpenCode that shows desktop alerts and plays sounds on completion, errors, permission requests and questions."),
            ),
            longDescription = listOf(
                SegText("OpenCode Notifications is a terminal notification plugin for OpenCode that sends desktop alerts and plays sounds on completion, errors, permission requests and questions."),
                SegText(" A shared policy, config and delivery core drives the v1 and v2 TUI adapters from a single JSONC config, with focus suppression, dedupe and per-event sounds via afplay on macOS and paplay on Linux."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2026,
            tags = listOf("opencode", "typescript", "notifications", "plugin"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("OpenCode Notifications is a terminal notification plugin for OpenCode that sends desktop alerts and sounds on completion, errors, permission requests and questions."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "OpenCode Notifications"),
                BlockParagraph(
                    listOf(
                        SegText("A shared policy, config and delivery core drives the v1 and v2 TUI adapters from one JSONC config, with focus suppression, dedupe and per-event sounds using afplay on macOS and paplay on Linux. Windows is not supported, and the plugin has no extra npm dependencies. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/opencode-notification"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("typescript")),
            links = listOf(Link(github, "https://github.com/Wikijito7/opencode-notification")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "Persona Injector",
            slug = "opencode-persona-injector",
            description = listOf(
                SegText("Persona Injector is an OpenCode plugin that injects persona prompts into agent system prompts."),
            ),
            longDescription = listOf(
                SegText("Persona Injector is an OpenCode plugin that injects persona prompts into agent system prompts. Personas are JSON files stored in \$HOME/.config/opencode/personas/, and the plugin ships jungle-mode.json."),
                SegText(" The persona dialog opens with Ctrl+Shift+M or /persona, the plugin supports a dual v1 and v2 plugin root, and the final system prompt is written to the wlib system sidecar for model-usage."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2026,
            tags = listOf("opencode", "typescript", "personas", "plugin"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Persona Injector is an OpenCode plugin that injects persona prompts into agent system prompts. Personas are JSON files in \$HOME/.config/opencode/personas/, and the plugin ships jungle-mode.json."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "Persona Injector"),
                BlockParagraph(
                    listOf(
                        SegText("The persona dialog opens with Ctrl+Shift+M or the /persona command. The plugin has a dual v1 and v2 plugin root and writes the final system prompt to the wlib system sidecar for model-usage. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/opencode-persona-injector"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("typescript")),
            links = listOf(Link(github, "https://github.com/Wikijito7/opencode-persona-injector")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "Skills and Agents",
            slug = "skills-and-agents",
            description = listOf(
                SegText("Skills and Agents is the collection of OpenCode agent definitions and skill files that is part of the zsh-config OpenCode setup."),
            ),
            longDescription = listOf(
                SegText("Skills and Agents holds the OpenCode agent definitions and skill files that are part of the zsh-config OpenCode setup, including 5 Markdown agents with YAML frontmatter: agents/coordinator.md as the primary agent plus developer, testing, qa and reviewer subagents."),
                SegText(" It also includes 9 skills, each with a SKILL.md file, and 4 example .tsx files."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2026,
            tags = listOf("opencode", "agents", "skills", "markdown"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Skills and Agents contains OpenCode agent definitions and skill files as part of the zsh-config OpenCode setup. The 5 Markdown agents are agents/coordinator.md as the primary agent plus developer, testing, qa and reviewer subagents."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "Skills and Agents"),
                BlockParagraph(
                    listOf(
                        SegText("The 9 skills, each with a SKILL.md file, are opencode-plugin, code-review, scan-project, bootstrapper, create-issue, create-skill, git-flow, opencode-dialogs and stress-test, alongside 4 example .tsx files. The content is Markdown and YAML, while GitHub reports TypeScript only because of the examples. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/skills-and-agents"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("typescript")),
            links = listOf(Link(github, "https://github.com/Wikijito7/skills-and-agents")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "ECIBotKt",
            slug = "ecibotkt",
            description = listOf(
                SegText("ECIBotKt is a custom Discord bot written in Kotlin based on the Python ECIBot."),
            ),
            longDescription = listOf(
                SegText("ECIBotKt is a custom Discord bot written in Kotlin based on the Python ECIBot, built with Gradle on Kord, the Ktor client, Koin and kotlinx.serialization."),
                SegText(" It uses LavaPlayer with LavaSrc for music, libdave-jvm for DAVE, local voice-encryption JARs and SonarCloud. The docs/brainstorm.md file is a roadmap and does not describe already finished features."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2024,
            tags = listOf("kotlin", "discord", "bot", "music"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("ECIBotKt is a custom Discord bot written in Kotlin based on the Python ECIBot. The project uses Gradle, Kord with local voice-encryption JARs, the Ktor client, Koin and kotlinx.serialization."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "ECIBotKt"),
                BlockParagraph(
                    listOf(
                        SegText("Music playback uses LavaPlayer with LavaSrc, and the project includes libdave-jvm for DAVE and SonarCloud analysis. The docs/brainstorm.md file is a roadmap, not a description of built features. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/ECIBotKt"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/ECIBotKt")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "ECIBot Web",
            slug = "ecibot-web",
            description = listOf(
                SegText("ECIBot Web is the web front-end for ECIBot."),
            ),
            longDescription = listOf(
                SegText("ECIBot Web is the web front-end for ECIBot, described on GitHub as Web for ECIBot. The repository README only contains the title and a TODO note, so this entry stays thin."),
                SegText(" Its package.json lists SvelteKit ^1.5.0, Svelte ^3.54.0, Vite ^4, TypeScript ^4.9.3 and Sass ^1.59.3, with ESLint and Prettier; the last activity was Merge PR #14."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2023,
            tags = listOf("svelte", "sveltekit", "web", "discord"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("ECIBot Web is the web front-end for ECIBot, described on GitHub as Web for ECIBot. The README only contains the title and a TODO note, so there are no further documented features."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "ECIBot Web"),
                BlockParagraph(
                    listOf(
                        SegText("The package.json lists SvelteKit ^1.5.0, Svelte ^3.54.0, Vite ^4, TypeScript ^4.9.3 and Sass ^1.59.3, plus ESLint and Prettier. The last activity on the repository was Merge PR #14. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/ecibot-web"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(
                lang("javascript"),
                lang("sass"),
            ),
            links = listOf(Link(github, "https://github.com/Wikijito7/ecibot-web")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "ECIBot Server",
            slug = "ecibot-server",
            description = listOf(
                SegText("ECIBot Server is the custom API for ecibot.wokis.es."),
            ),
            longDescription = listOf(
                SegText("ECIBot Server is the custom API behind ecibot.wokis.es, built with Ktor and JWT authentication, MongoDB, Koin, Bcrypt, JavaMail and Micrometer with Prometheus metrics."),
                SegText(" Its README documents rate-limited user, auth and 2FA routes for login, register, email verification and password recovery, and the server can be run from Application.kt or as a fat JAR."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2023,
            tags = listOf("kotlin", "ktor", "mongodb", "api"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("ECIBot Server is the custom API for ecibot.wokis.es, built with Ktor and JWT authentication, MongoDB, Koin, Bcrypt, JavaMail and Micrometer with Prometheus metrics."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "ECIBot Server"),
                BlockParagraph(
                    listOf(
                        SegText("The README documents rate-limited user, auth and 2FA routes for login, register, email verification and password recovery. The server can be run from Application.kt or from a fat JAR. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/ecibot-server"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/ecibot-server")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "shiny-tribble",
            slug = "shiny-tribble",
            description = listOf(
                SegText("shiny-tribble is a server that saves and retrieves information from ESP32 clients that use it as a backup."),
            ),
            longDescription = listOf(
                SegText("shiny-tribble is a server that saves and retrieves information from ESP32 clients using it as a backup. It also serves as a base Ktor project for Wokis network projects with user routing."),
                SegText(" It is written in Kotlin with the Ktor client and server, MongoDB, Koin, JWT and Micrometer Prometheus; master has 2 commits dated 2025-11-29 and a feature/create-sensor-routing branch exists with no sensor endpoints verified on master."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2025,
            tags = listOf("kotlin", "ktor", "esp32", "backend"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("shiny-tribble is a server that saves and retrieves information from ESP32 clients using it as a backup. It is also a base Ktor project for Wokis network projects with user routing."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "shiny-tribble"),
                BlockParagraph(
                    listOf(
                        SegText("The project uses Kotlin with the Ktor client and server, MongoDB, Koin, JWT and Micrometer Prometheus. Master has 2 commits dated 2025-11-29, and a feature/create-sensor-routing branch exists with no sensor endpoints verified on master. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/shiny-tribble"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/shiny-tribble")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "Didactic Potato",
            slug = "didactic-potato",
            description = listOf(
                SegText("Didactic Potato is an Android app for the shiny-tribble server built with Clean Architecture."),
            ),
            longDescription = listOf(
                SegText("Didactic Potato is an Android app for the shiny-tribble server with Clean Architecture, written in Kotlin using Jetpack Compose, Koin 4.1.1, the Ktor client 2.3.12 with OkHttp, kotlinx.serialization, Coroutines and StateFlow, and EncryptedSharedPreferences."),
                SegText(" Its README lists sensor data monitoring and token authentication as done, while Room, tests, UI errors and sensor pairing are marked as in progress."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2026,
            tags = listOf("kotlin", "android", "jetpack-compose", "esp32"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("Didactic Potato is an Android app for the shiny-tribble server built with Clean Architecture. It is written in Kotlin with Jetpack Compose, Koin 4.1.1, the Ktor client 2.3.12 with OkHttp, kotlinx.serialization, Coroutines and StateFlow, and EncryptedSharedPreferences."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "Didactic Potato"),
                BlockParagraph(
                    listOf(
                        SegText("The README lists sensor data monitoring and token authentication as done, while Room, tests, UI errors and sensor pairing are marked as in progress. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/didactic-potato"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/didactic-potato")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "effective-spork",
            slug = "effective-spork",
            description = listOf(
                SegText("effective-spork is a set of custom Arduino scripts for ESP32S3 boards."),
            ),
            longDescription = listOf(
                SegText("effective-spork contains custom Arduino scripts for ESP32S3 with two sketches: a master that reads a DHT22 sensor, displays data on a screen and pulls the last uploaded data per satellite including name and battery from the server."),
                SegText(" A satellite sketch reads a DHT22 sensor and uploads to the server. The sketches require DHT22 sensors, Adafruit DHT, HTTPClient, ArduinoJson 7 or newer and U8g2; a server and website are marked as coming soon and are not part of this repository."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2025,
            tags = listOf("esp32", "arduino", "dht22", "embedded"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("effective-spork contains custom Arduino scripts for ESP32S3 boards. The master sketch reads a DHT22 sensor, displays data on a screen and pulls the last uploaded data per satellite including name and battery from the server."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "effective-spork"),
                BlockParagraph(
                    listOf(
                        SegText("The satellite sketch reads a DHT22 sensor and uploads to the server. The sketches require DHT22 sensors, Adafruit DHT, HTTPClient, ArduinoJson 7 or newer and U8g2. The server and website are marked as coming soon and are not included. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/effective-spork"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("cpp")),
            links = listOf(Link(github, "https://github.com/Wikijito7/effective-spork")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "DataAPI",
            slug = "dataapi",
            description = listOf(
                SegText("DataAPI is a custom REST API written in Ktor with Bearer token authentication."),
            ),
            longDescription = listOf(
                SegText("DataAPI is a custom REST API in Ktor and Kotlin with Bearer token authentication through the /token/ routes, and its SQLite database is created automatically at ./bd/database.db."),
                SegText(" Routes cover /, /token/{hash}/ and /data/{client-id}/ for GET and POST, where items have id, title, description, urlImage and isFavorite. It uses Ktor with Netty, auth-jwt and gson, Exposed 0.30.1 and sqlite-jdbc, and builds a fat JAR with ./gradlew clean shadowJar."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2021,
            tags = listOf("kotlin", "ktor", "sqlite", "api"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("DataAPI is a custom REST API written in Ktor and Kotlin with Bearer token authentication via the /token/ routes. Its SQLite database is created automatically at ./bd/database.db."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "DataAPI"),
                BlockParagraph(
                    listOf(
                        SegText("The routes are /, /token/{hash}/ and /data/{client-id}/ for GET and POST, with items having id, title, description, urlImage and isFavorite. The stack is Ktor with Netty, auth-jwt and gson, Exposed 0.30.1 and sqlite-jdbc, and a fat JAR is built with ./gradlew clean shadowJar. "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/DataAPI"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(lang("kotlin")),
            links = listOf(Link(github, "https://github.com/Wikijito7/DataAPI")),
            visible = true,
            featured = false,
        ),
        ProjectInput(
            title = "ane",
            slug = "ane",
            description = listOf(
                SegText("ane is a Spigot and Bukkit Minecraft plugin whose plugin.yml name is AbsolutelyNotEssentials."),
            ),
            longDescription = listOf(
                SegText("ane is a Spigot and Bukkit Minecraft plugin with plugin.yml name AbsolutelyNotEssentials and main class me.wikyfg.ane.ANEMain. The GitHub description reads Absolutly not Essentials."),
                SegText(" Its Maven project uses Java 1.8 and Kotlin 1.4.32 with spigot-api 1.18-R0.1-SNAPSHOT and api-version 1.13. There is no README, so the description relies on the code and manifest; the commands are /home, /sethome, /spawn, /back, /tp, /pagar, /balance, /jail, /day, /night, /rain, /sun, /savexp and /setspawn."),
            ),
            gallery = listOf(
                GalleryImage("/img/icon-192.png", "no logo"),
            ),
            year = 2019,
            tags = listOf("minecraft", "spigot", "plugin", "java"),
            sections = listOf(
                BlockHeading("Overview"),
                BlockParagraph(
                    listOf(
                        SegText("ane is a Spigot and Bukkit Minecraft plugin with plugin.yml name AbsolutelyNotEssentials and main class me.wikyfg.ane.ANEMain. The repository has no README, so its details come from the code and manifest."),
                    ),
                ),
                BlockImage("/img/icon-192.png", "no logo", "ane"),
                BlockParagraph(
                    listOf(
                        SegText("The Maven project uses Java 1.8 and Kotlin 1.4.32 with spigot-api 1.18-R0.1-SNAPSHOT and api-version 1.13. The commands are /home, /sethome, /spawn, /back, /tp, /pagar, /balance, /jail, /day, /night, /rain, /sun, /savexp and /setspawn, and ANEMain.onEnable() logs \"Absolutely Not Essentials has been enabled\". "),
                        SegLink("The source code is on GitHub.", "https://github.com/Wikijito7/ane"),
                    ),
                ),
            ),
            image = "/img/icon-192.png",
            imageAlt = "no logo",
            languages = listOf(
                lang("java"),
                lang("kotlin"),
            ),
            links = listOf(Link(github, "https://github.com/Wikijito7/ane")),
            visible = true,
            featured = false,
        ),
    )
}
