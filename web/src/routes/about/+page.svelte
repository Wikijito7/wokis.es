<script lang="ts">
	import { onMount } from 'svelte';
	import { getLanguages, getProjects } from '#lib/api';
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

	let languages = $state<Language[]>([]);
	let projects = $state<Project[]>([]);
	let projectsLoaded = $state(false);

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

	const tools: string[] = [
		'Ktor',
		'Koin',
		'Jetpack Compose',
		'SvelteKit',
		'OpenCode plugins',
		'Arduino / ESP32'
	];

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
			.join(' · ');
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
		return [...new Set(labels)].join(' · ');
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
	<div class="about-wave-top">
		<Wave variant="green" />
	</div>

	<div class="about-container">
		<section class="about-section">
			<h1 class="about-title">About me</h1>
			<div class="about-intro">
				<img class="about-avatar" src="/img/me.jpg" alt="Cristian, also known as Wokis" />
				<div class="about-bio">
					<p>
						Most of my work lives in Kotlin: backend services, HTTP APIs and the Android apps that
						talk to them. I like small modules, clear data models and error messages that actually
						say what went wrong. I care about software staying maintainable after the first
						release, and I'd rather delete code than pile it up. I'm mostly self-taught and have
						been writing code for over a decade, driven by curiosity: digging into new tech,
						taking on technical challenges, tuning performance, proposing architecture
						improvements and tinkering with new tools.
					</p>
					<p>
						My focus stays on Android, with a lasting interest in good practices, performance,
						accessibility and modern tooling. Outside of code I'm usually reading science
						fiction, following space news, poking at my homelab or relaxing with a cat nearby.
						I'm based in Puerto Real (Cádiz) and work in both Spanish and English.
					</p>
				</div>
			</div>
			<p class="about-glance">
				Android Tech Lead · Andalucía · GitHub: Wikijito7
			</p>
		</section>

		<section class="about-section about-band">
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
			<ul class="about-chips">
				{#each tools as tool (tool)}
					<li class="about-chip">{tool}</li>
				{/each}
			</ul>
			<p class="about-lead">What I work with:</p>
			<ul class="about-tech">
				<li class="about-tech-row">
					<strong class="about-tech-domain">Backend</strong>
					<span class="about-tech-list">
						Kotlin, Ktor, Koin, MongoDB ·
						<a
							href="https://github.com/Wikijito7/shiny-tribble"
							target="_blank"
							rel="noopener noreferrer">shiny-tribble</a
						>
						, <a
							href="https://github.com/Wikijito7/ecibot-server"
							target="_blank"
							rel="noopener noreferrer">ecibot-server</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Android</strong>
					<span class="about-tech-list">
						Jetpack Compose, Koin, Ktor client ·
						<a
							href="https://github.com/Wikijito7/didactic-potato"
							target="_blank"
							rel="noopener noreferrer">didactic-potato</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Web</strong>
					<span class="about-tech-list">
						SvelteKit, TypeScript ·
						<a
							href="https://github.com/Wikijito7/ecibot-web"
							target="_blank"
							rel="noopener noreferrer">ecibot-web</a
						>, <a
							href="https://github.com/Wikijito7/opencode-model-usage"
							target="_blank"
							rel="noopener noreferrer">opencode-model-usage</a
						>
					</span>
				</li>
				<li class="about-tech-row">
					<strong class="about-tech-domain">Embedded</strong>
					<span class="about-tech-list">
						ESP32S3, C++ ·
						<a
							href="https://github.com/Wikijito7/effective-spork"
							target="_blank"
							rel="noopener noreferrer">effective-spork</a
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
		position: relative;
	}

	.about-wave-top {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 130px;
		overflow: hidden;
		pointer-events: none;
		transform-origin: top center;
		transform: scaleY(0.7);
	}

	.about-wave-top :global(.wave) {
		display: block;
		width: 100%;
		height: auto;
		opacity: 0.95;
	}

	.about-container {
		--about-text: #1b1f24;
		position: relative;
		z-index: 1;
		display: flex;
		flex-flow: column;
		gap: 2.5em;
		width: min(100%, 1120px);
		max-width: 100%;
		margin: 0 auto;
		/* Top padding clears the ~54px tall fixed nav so the heading is never hidden under it. */
		padding: 9em 2em 2.5em;
		box-sizing: border-box;
	}

	.about-section {
		margin: 0;
		width: 100%;
		box-sizing: border-box;
	}

	.about-band {
		width: auto;
		margin-inline: -2em;
		padding: 2em;
		background: #eaf7ef;
	}

	.about-title {
		margin: 0 0 1em;
		font-size: 2.5em;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-intro {
		display: flex;
		flex-flow: row wrap;
		gap: 1.75em;
		align-items: center;
		width: 100%;
	}

	.about-avatar {
		width: 150px;
		height: 150px;
		flex: 0 0 150px;
		border-radius: 50%;
		object-fit: cover;
		border: 3px solid var(--card_border);
		box-sizing: border-box;
	}

	.about-bio {
		display: flex;
		flex-flow: column;
		gap: 1em;
		flex: 1 1 280px;
		min-width: 0;
	}

	.about-bio p {
		margin: 0;
		font-size: 1.05em;
		color: var(--about-text);
		line-height: 1.7;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-glance {
		margin: 1.25em 0 0 calc(150px + 1.75em);
		font-size: 0.95em;
		line-height: 1.5;
		color: var(--about-text);
		opacity: 0.85;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-heading {
		margin: 0 0 1em;
		padding-bottom: 0.35em;
		border-bottom: 2px solid var(--card_border);
		font-size: 1.75em;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-lead {
		margin: 1em 0 0.4em;
		font-weight: 600;
		color: var(--about-text);
		text-align: left;
	}

	.about-lead:first-of-type {
		margin-top: 0;
	}

	.about-langs {
		display: flex;
		flex-flow: row wrap;
		gap: 0.75em 1.25em;
		justify-content: flex-start;
		margin: 0.25em 0 0;
	}

	.about-earlier {
		margin: 0.25em 0 0;
		font-size: 0.95em;
		line-height: 1.5;
		color: var(--about-text);
		opacity: 0.72;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-chips {
		display: flex;
		flex-flow: row wrap;
		gap: 0.5em;
		list-style: none;
		padding: 0;
		margin: 0.4em 0 0;
		justify-content: flex-start;
	}

	.about-chip {
		padding: 0.2em 0.75em;
		border-radius: 999px;
		border: 1px solid var(--card_border);
		background: #eaf7ef;
		color: var(--nav_background);
		font-size: 0.9em;
		font-weight: 600;
		line-height: 1.4;
		white-space: nowrap;
	}

	.about-tech {
		list-style: none;
		display: flex;
		flex-flow: column;
		gap: 0.5em;
		padding: 0;
		margin: 0.4em 0 0;
	}

	.about-tech-row {
		display: flex;
		flex-flow: row wrap;
		align-items: baseline;
		gap: 0.25em 1em;
		margin: 0;
		padding: 0;
		text-align: left;
		color: var(--about-text);
	}

	.about-tech-domain {
		flex: 0 0 6.5em;
		color: var(--nav_background);
		font-weight: 700;
	}

	.about-tech-list {
		flex: 1 1 260px;
		min-width: 0;
		color: var(--about-text);
		line-height: 1.6;
		overflow-wrap: anywhere;
	}

	.about-tech-list a {
		color: var(--nav_background);
		text-decoration: none;
	}

	.about-tech-list a:hover,
	.about-tech-list a:focus-visible {
		color: var(--linkhover);
		text-decoration: underline;
	}

	.about-status {
		margin: 0;
		color: var(--about-text);
		text-align: left;
	}

	.about-timeline {
		list-style: none;
		padding: 0 0 0 1.25em;
		margin: 0;
		width: 100%;
		box-sizing: border-box;
		border-left: 2px solid var(--card_border);
	}

	.timeline-item {
		display: flex;
		flex-flow: row nowrap;
		gap: 1em;
		align-items: baseline;
		padding: 0 0 0.9em;
		text-align: left;
	}

	.timeline-item:last-child {
		padding-bottom: 0;
	}

	.timeline-year {
		flex: 0 0 3.2em;
		color: var(--about-text);
		font-size: 0.9em;
		font-weight: 700;
		line-height: 1.6;
		white-space: nowrap;
	}

	.timeline-body {
		display: flex;
		flex-flow: row wrap;
		align-items: baseline;
		gap: 0.1em 0.75em;
		flex: 1 1 auto;
		min-width: 0;
	}

	.timeline-title {
		margin: 0;
		font-size: 1.1em;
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
		color: var(--about-text);
		opacity: 0.72;
		font-size: 0.85em;
		line-height: 1.4;
	}

	@media (max-width: 1100px) {
		.about-wave-top {
			transform: scaleY(0.8);
		}
	}

	@media (min-width: 1600px) {
		.about-wave-top {
			transform: scaleY(0.45);
		}
	}

	@media (min-width: 2200px) {
		.about-wave-top {
			transform: scaleY(0.34);
		}
	}

	@media only screen and (max-width: 885px) {
		.about-wave-top {
			transform: scaleY(1);
		}

		.about-container {
			/* Top padding clears the ~54px tall fixed nav on small screens too. */
			padding: 8em 1em 2em;
			gap: 2em;
		}

		.about-band {
			padding: 1.5em 1em;
			margin-inline: -1em;
		}

		.about-intro {
			flex-flow: column;
			gap: 1em;
			align-items: flex-start;
		}

		.about-avatar {
			width: 160px;
			height: 160px;
			flex: 0 0 auto;
			margin: 0 auto;
		}

		.about-bio {
			flex: 0 0 auto;
			width: 100%;
		}

		.about-glance {
			margin-left: 0;
		}

		.timeline-item {
			flex-flow: column;
			gap: 0.15em;
			padding-bottom: 0.9em;
		}

		.timeline-year {
			flex: 0 0 auto;
		}

		.about-chips {
			gap: 0.4em;
		}

		.about-tech-row {
			flex-flow: column;
			gap: 0.15em;
		}

		.about-tech-domain {
			flex: 0 0 auto;
		}
	}

	@media (max-width: 500px) {
		.about-wave-top {
			transform: scaleY(1.7);
		}
	}
</style>
