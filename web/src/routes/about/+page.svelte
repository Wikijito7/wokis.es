<script lang="ts">
	import { onMount } from 'svelte';
	import { getLanguages, getProjects } from '#lib/api';
	import { hasProjectsCache, peekLanguages, peekProjects } from '#lib/dataCache';
	import type { Language, Project } from '#lib/types';
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import LangDot from '#lib/components/LangDot.svelte';

	interface TimelineEntry {
		id: number;
		slug: string;
		title: string;
		year: number | null;
		tech: string;
	}

	let languages = $state<Language[]>(peekLanguages());
	let projects = $state<Project[]>(peekProjects());
	let projectsLoaded = $state(hasProjectsCache());

	async function loadLanguages() {
		try {
			languages = await getLanguages();
		} catch (error) {
			console.error('Failed to load languages', error);
		}
	}

	async function loadProjects() {
		try {
			projects = await getProjects();
		} catch (error) {
			console.error('Failed to load projects', error);
		} finally {
			projectsLoaded = true;
		}
	}

	onMount(() => {
		void loadLanguages();
		void loadProjects();
	});

	const tools: string[] = ['Ktor', 'Koin', 'Jetpack Compose', 'OpenCode plugins'];

	const primaryLanguages: Language[] = $derived.by(() => {
		const order = ['kotlin', 'typescript'];
		return order
			.map((name) => languages.find((language) => language.className === name))
			.filter((language): language is Language => language !== undefined);
	});

	const earlierLanguages: string = $derived.by(() => {
		const order = ['java', 'python', 'javascript'];
		return order
			.map((name) => languages.find((language) => language.className === name)?.label)
			.filter((label): label is string => label !== undefined && label.trim().length > 0)
			.join(', ');
	});

	function techHint(project: Project): string {
		const labels = [
			...project.languages
				.filter((language) => language.className !== 'sass')
				.map(
					(language) =>
						languages.find((entry) => entry.className === language.className)?.label ??
						language.label
				),
			...project.tags
		].filter((label) => label.trim().length > 0);
		return [...new Set(labels)].join(', ');
	}

	const timeline = $derived.by<TimelineEntry[]>(() =>
		[...projects]
			.map((project) => ({
				id: project.id,
				slug: project.slug,
				title: project.title,
				year: project.year && project.year > 0 ? project.year : null,
				tech: techHint(project)
			}))
			.sort((a, b) => {
				const yearDiff = (b.year ?? 0) - (a.year ?? 0);
				if (yearDiff !== 0) return yearDiff;
				return a.title.localeCompare(b.title);
			})
	);
</script>

<svelte:head>
	<title>About me | Wokis</title>
	<meta
		name="description"
		content="A closer look at Cristian, also known as Wokis: the Kotlin services and Android apps he builds, the languages and tools he reaches for, and the projects he has worked on."
	/>
</svelte:head>

<Nav />

<main>
	<header>
		<div class="hero">
			<img class="avatar" src="/img/me.jpg" alt="Cristian, also known as Wokis" />
			<div class="hero-text">
				<h1>Android Tech Lead</h1>
				<p class="hero-line">
					My day job is Android development in Kotlin. Backend services and HTTP APIs are mostly
					what I build on the side.
				</p>
			</div>
		</div>
	</header>

	<Wave variant="green" />

	<div class="about-container">
		<section class="about-section">
			<h2 class="about-heading">Who I am</h2>
			<div class="who">
				<p>
					I'm mostly self-taught and have been writing code for over a decade, driven by
					curiosity: digging into new tech, taking on technical challenges, tuning performance,
					proposing architecture improvements and tinkering with new tools. I work with a modular
					architecture on Kotlin, Jetpack Compose, Room, Coroutines and Koin, test with JUnit and
					Mockk, and automate tasks with GitHub Actions plus small Python and Bash scripts for
					Linux and macOS.
				</p>
				<p>
					My focus stays on Android, with a lasting interest in good practices, performance,
					accessibility and modern tooling. Outside of code I'm usually reading science fiction,
					following space news, poking at my homelab or relaxing with a cat nearby. I'm based in
					Puerto Real (Cádiz) and work in both Spanish and English.
				</p>
			</div>
		</section>

		<section class="about-section">
			<h2 class="about-heading">Skills &amp; tech</h2>
			<p class="about-lead">Languages I reach for:</p>
			<div class="about-langs">
				{#each primaryLanguages as language (language.className)}
					<LangDot
						label={language.label}
						className={language.className}
						color={language.color ?? undefined}
					/>
				{/each}
			</div>
			<p class="about-lead">Earlier work:</p>
			<p class="about-earlier">{earlierLanguages}</p>
			<p class="about-lead">Day-to-day tools:</p>
			<p class="about-tools">{tools.join(', ')}</p>
			<p class="about-lead">What I work with:</p>
			<ul class="about-tech">
				<li class="about-tech-row">
					<strong class="about-tech-domain">Backend</strong>
					<span class="about-tech-list">
						Kotlin, Ktor, Koin, MongoDB,
						<a
							href="https://github.com/Wikijito7/shiny-tribble"
							target="_blank"
							rel="noopener noreferrer">shiny-tribble</a
						>,
						<a
							href="https://github.com/Wikijito7/ecibot-server"
							target="_blank"
							rel="noopener noreferrer">ecibot-server</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Android</strong>
					<span class="about-tech-list">
						Jetpack Compose, Koin, Ktor client,
						<a
							href="https://github.com/Wikijito7/ProjectFinance-Android"
							target="_blank"
							rel="noopener noreferrer">ProjectFinance-Android</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Web</strong>
					<span class="about-tech-list">
						SvelteKit, TypeScript,
						<a
							href="https://github.com/Wikijito7/ecibot-web"
							target="_blank"
							rel="noopener noreferrer">ecibot-web</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Embedded</strong>
					<span class="about-tech-list">
						ESP32S3, C++,
						<a
							href="https://github.com/Wikijito7/effective-spork"
							target="_blank"
							rel="noopener noreferrer">effective-spork</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Tooling</strong>
					<span class="about-tech-list">
						TypeScript, OpenCode plugins,
						<a
							href="https://github.com/Wikijito7/opencode-model-usage"
							target="_blank"
							rel="noopener noreferrer">opencode-model-usage</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">AI Harnesses</strong>
					<span class="about-tech-list">
						TypeScript, Markdown,
						<a
							href="https://github.com/Wikijito7/skills-and-agents"
							target="_blank"
							rel="noopener noreferrer">skills-and-agents</a
						>
					</span>
				</li>
			</ul>
		</section>

		<section class="about-section">
			<h2 class="about-heading">Projects &amp; experience</h2>
			{#if !projectsLoaded}
				<p class="about-status">Loading projects…</p>
			{:else if timeline.length === 0}
				<p class="about-status">No projects to show yet.</p>
			{:else}
				<ol class="about-timeline">
					{#each timeline as entry (entry.id)}
						<li class="timeline-item">
							{#if entry.year !== null}
								<span class="timeline-year">{entry.year}</span>
							{/if}
							<div class="timeline-body">
								<h3 class="timeline-title">
									<a href={'/projects/' + entry.slug}>{entry.title}</a>
								</h3>
								{#if entry.tech}
									<span class="timeline-tech">{entry.tech}</span>
								{/if}
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</section>
	</div>

	<Wave variant="dark" />
</main>

<Footer />

<style>
	main {
		--paper: #fdfdfd;
		background: var(--paper);
	}

	main :global(.wave) {
		display: block;
		width: 100%;
		height: auto;
		margin: 0;
	}

	.hero {
		margin: 0 auto;
		display: flex;
		flex-flow: row wrap;
		justify-content: space-between;
		width: min(100%, 1200px);
		padding: 0;
		gap: 0;
		text-align: left;
	}

	header .avatar {
		border-radius: 50%;
		width: 350px;
		height: auto;
		margin: 0 1em;
		border: 0;
	}

	.hero-text {
		width: 50%;
		margin: auto 0;
		min-width: 0;
		box-sizing: border-box;
		text-align: left;
	}

	header .hero-line {
		margin: 0.5em 1em 0.5em 0;
		font-size: 1em;
		line-height: 1.5;
		color: var(--text-color);
		text-align: justify;
		overflow-wrap: anywhere;
	}

	.about-container {
		--about-text: #1b1f24;
		width: 100%;
		max-width: 1120px;
		margin: 0 auto;
		padding: 2em 1.5em 3em;
		display: flex;
		flex-flow: column;
		gap: 2.75em;
		box-sizing: border-box;
		text-align: left;
	}

	.about-section {
		margin: 0;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
	}

	.about-heading {
		margin: 0 0 1em;
		padding-bottom: 0.35em;
		border-bottom: 1px solid var(--card_border);
		font-size: 2em;
		line-height: 1.25;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.who p {
		margin: 0 0 0.9em;
		font-size: 1.15em;
		line-height: 1.7;
		color: var(--about-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.who p:last-child {
		margin-bottom: 0;
	}

	.about-lead {
		margin: 1.25em 0 0.5em;
		font-size: 1.2em;
		font-weight: 600;
		color: var(--about-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-lead:first-of-type {
		margin-top: 0;
	}

	.about-langs {
		display: flex;
		flex-flow: row wrap;
		align-items: center;
		gap: 0.6em 1.8em;
		margin: 0.25em 0 0.5em;
	}

	.about-langs :global(.row-langs) {
		display: inline-flex;
		flex-flow: row nowrap;
		align-items: center;
		margin-right: 0;
		font-size: 1.15em;
		color: var(--about-text);
	}

	.about-langs :global(.row-langs p) {
		margin: 0;
	}

	.about-langs :global(.circle) {
		display: inline-block;
		width: 0.75em;
		height: 0.75em;
		border-radius: 50%;
		margin-right: 0.5em;
		flex: 0 0 auto;
	}

	.about-earlier {
		margin: 0.25em 0 0.5em;
		font-size: 1.15em;
		line-height: 1.65;
		color: var(--about-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-tools {
		margin: 0.25em 0 0.5em;
		font-size: 1.15em;
		line-height: 1.65;
		color: var(--about-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-tech {
		list-style: none;
		padding: 0;
		margin: 0.5em 0 0;
		display: flex;
		flex-flow: column;
		gap: 0.55em;
	}

	.about-tech-row {
		display: flex;
		flex-flow: row nowrap;
		align-items: baseline;
		gap: 0.25em 1em;
		margin: 0;
		padding: 0;
		font-size: 1.15em;
		line-height: 1.6;
		color: var(--about-text);
		text-align: left;
	}

	.about-tech-domain {
		flex: 0 0 6.5em;
		color: var(--nav_background);
		font-weight: 700;
	}

	.about-tech-list {
		flex: 1 1 auto;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.about-tech-list a {
		color: var(--nav_background);
		text-decoration: none;
	}

	.about-tech-list a:hover,
	.about-tech-list a:focus-visible {
		color: var(--nav_background);
		text-decoration: underline;
	}

	.about-status {
		margin: 0;
		font-size: 1.15em;
		line-height: 1.65;
		color: var(--about-text);
		text-align: left;
	}

	.about-timeline {
		list-style: none;
		padding: 0 0 0 1.4em;
		margin: 0;
		width: 100%;
		box-sizing: border-box;
		border-left: 2px solid var(--card_border);
	}

	.timeline-item {
		display: flex;
		flex-flow: row nowrap;
		align-items: baseline;
		gap: 1.25em;
		padding: 0 0 1em;
		margin: 0;
		text-align: left;
	}

	.timeline-item:last-child {
		padding-bottom: 0;
	}

	.timeline-year {
		flex: 0 0 3.4em;
		color: var(--about-text);
		font-size: 1.05em;
		font-weight: 700;
		line-height: 1.5;
		white-space: nowrap;
	}

	.timeline-body {
		display: flex;
		flex-flow: row wrap;
		align-items: baseline;
		gap: 0.15em 0.85em;
		flex: 1 1 auto;
		min-width: 0;
	}

	.timeline-title {
		margin: 0;
		font-size: 1.3em;
		font-weight: 700;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}

	.timeline-title a {
		color: var(--nav_background);
		text-decoration: none;
	}

	.timeline-title a:hover,
	.timeline-title a:focus-visible {
		color: var(--linkhover);
		text-decoration: underline;
	}

	.timeline-tech {
		font-size: 0.95em;
		line-height: 1.5;
		color: var(--about-text);
		opacity: 0.7;
		overflow-wrap: anywhere;
	}

	@media only screen and (max-width: 885px) {
		:global(:root) {
			--width: 90%;
		}

		.hero {
			margin: auto;
			width: var(--width);
			padding: 0;
			flex-flow: row wrap;
			align-items: flex-start;
			justify-content: space-between;
			gap: 0;
		}

		header .avatar {
			width: 250px;
			height: auto;
			margin: 1em auto;
		}

		.hero-text {
			margin: 1em 1.5em;
			width: 100%;
		}

		header h1,
		header .hero-line {
			width: 100%;
			margin: 0.5em auto;
		}

		.about-container {
			padding: 2em 0 2.5em;
			gap: 2.25em;
		}

		.about-section {
			margin: auto;
			width: var(--width);
		}

		.about-heading {
			font-size: 1.75em;
		}

		.about-tech-row {
			flex-flow: column;
			gap: 0.15em;
		}

		.about-tech-domain {
			flex: 0 0 auto;
		}

		.timeline-item {
			flex-flow: column;
			gap: 0.15em;
		}

		.timeline-year {
			flex: 0 0 auto;
		}
	}
</style>
