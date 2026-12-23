<script lang="ts">
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import LangDot from '#lib/components/LangDot.svelte';
	import type { LanguageClassName } from '#lib/types';

	interface LanguageSkill {
		label: string;
		className: LanguageClassName;
	}

	interface TimelineEntry {
		title: string;
		slug: string;
		year: number;
		summary: string;
		extra?: { label: string; href: string };
	}

	interface SocialLink {
		label: string;
		text: string;
		href: string;
		icon: string;
		external: boolean;
	}

	const languages: LanguageSkill[] = [
		{ label: 'Kotlin', className: 'kotlin' },
		{ label: 'Java', className: 'java' },
		{ label: 'Python', className: 'python' },
		{ label: 'JavaScript', className: 'javascript' },
		{ label: 'SASS', className: 'sass' }
	];

	const tools: string[] = ['Ktor', 'Android', 'SQLite', 'Svelte'];

	const timeline: TimelineEntry[] = [
		{
			title: 'ECIBot',
			slug: 'ecibot',
			year: 2023,
			summary:
				'A custom Discord bot written in Python with a music player, DALL-E image generation, GPT-3 support and plenty of commands. It can be invited to any Discord server.'
		},
		{
			title: 'Anytime',
			slug: 'anytime',
			year: 2022,
			summary:
				'A web app that lets you follow your job shifts, simulating a real clock-in and clock-out system. Users can edit their profile and clock in or out, while admins can edit the shifts of every user.'
		},
		{
			title: 'Project Finance',
			slug: 'project-finance',
			year: 2021,
			summary:
				'An Android app built in Kotlin that keeps track of your deposits and expenses month by month, powered by a Ktor back-end server.',
			extra: { label: 'Project Finance Server', href: '/projects/project-finance-server' }
		},
		{
			title: 'Keepit',
			slug: 'keepit',
			year: 2021,
			summary:
				'A note program developed in Python as a final degree project. You can create, view, delete and search notes by title, category or label.'
		},
		{
			title: 'SpaceDroid',
			slug: 'spacedroid',
			year: 2021,
			summary:
				'A retro-inspired arcade game made in Java where you destroy enemy ships and collect power-ups to increase your score.'
		},
		{
			title: 'Spanish Card Game',
			slug: 'spanish-card-game',
			year: 2020,
			summary:
				'A Python implementation of the Spanish "Mona" card game, built with Pygame for up to 10 players. The game is infinite and always has a winner.'
		},
		{
			title: 'LifeProject',
			slug: 'lifeproject',
			year: 2020,
			summary:
				'A Java survival and city-management game where you act as the god of a civilization, managing food, water, wood and stone while enemies and random events add difficulty.'
		},
		{
			title: 'CardsCardsCards',
			slug: 'cardscardscards',
			year: 2019,
			summary:
				'A Java card game inspired by Yu-Gi-Oh! and filled with humorous Spanish imagery, co-developed with Cadox and split into Client and Server modules.'
		}
	];

	const socials: SocialLink[] = [
		{
			label: 'Twitter',
			text: '@WokisHere',
			href: 'https://twitter.com/WokisHere',
			icon: 'fab fa-twitter',
			external: true
		},
		{
			label: 'Github',
			text: 'Wikijito7',
			href: 'https://github.com/Wikijito7',
			icon: 'fab fa-github',
			external: true
		},
		{
			label: 'Email',
			text: 'wokis@wokis.es',
			href: 'mailto:wokis@wokis.es',
			icon: 'fas fa-envelope',
			external: false
		},
		{
			label: 'Open source',
			text: "I'm open source!",
			href: 'https://github.com/Wikijito7/wokis.es',
			icon: 'fab fa-github',
			external: true
		}
	];
</script>

<svelte:head>
	<title>About me | Wokis</title>
	<meta
		name="description"
		content="Learn about Wokis, also known as Cristian: a backend and Android developer who loves cats and Space. Discover the tech he uses, the projects he has built and how to get in touch."
	/>
</svelte:head>

<Nav />

<main>
	<header id="about" class="about-hero">
		<section id="header-projects">
			<h1 class="center">About me</h1>
			<p class="subtitle">Backend developer and Android tinkerer who loves cats and Space.</p>
		</section>
	</header>
	<Wave variant="green" />

	<div class="about-container">
		<article class="col project about-card">
			<h2 class="about-heading">Hi, I'm Wokis!</h2>
			<div class="about-bio">
				<img class="about-avatar" src="/img/me.jpg" alt="Cristian, also known as Wokis" />
				<div class="about-bio-text">
					<p class="about-paragraph">
						I'm Wokis! My real name is Cristian. I love cats and Space. I mostly create backend systems and
						applications but I can do frontend solutions as well.
					</p>
					<p class="about-paragraph">
						You can check my work down below! Also, you can contact me using
						<a href="https://twitter.com/WokisHere" target="_blank" rel="noopener noreferrer">Twitter</a> or
						sending me an <a href="mailto:wokis@wokis.es">email</a>.
					</p>
				</div>
			</div>
		</article>

		<article class="col project about-card">
			<h2 class="about-heading">Skills &amp; tech</h2>
			<p class="about-lead">Languages I work with:</p>
			<div class="about-langs">
				{#each languages as language (language.className)}
					<LangDot label={language.label} className={language.className} />
				{/each}
			</div>
			<p class="about-lead">Tools and frameworks:</p>
			<ul class="about-chips">
				{#each tools as tool (tool)}
					<li class="about-chip">{tool}</li>
				{/each}
			</ul>
		</article>

		<article class="col project about-card">
			<h2 class="about-heading">Projects &amp; experience</h2>
			<ol class="about-timeline">
				{#each timeline as entry (entry.slug)}
					<li class="timeline-item">
						<span class="timeline-year">{entry.year}</span>
						<div class="timeline-body">
							<h3 class="timeline-title">
								<a href={'/projects/' + entry.slug}>{entry.title}</a>
							</h3>
							<p class="timeline-summary">{entry.summary}</p>
							{#if entry.extra}
								<p class="timeline-extra">
									<a href={entry.extra.href}>{entry.extra.label}</a>
								</p>
							{/if}
						</div>
					</li>
				{/each}
			</ol>
		</article>

		<article class="col project about-card">
			<h2 class="about-heading">Let's get in touch</h2>
			<div class="about-socials">
				{#each socials as social (social.href)}
					<a
						class="about-social"
						href={social.href}
						target={social.external ? '_blank' : undefined}
						rel={social.external ? 'noopener noreferrer' : undefined}
					>
						<i class={social.icon} aria-hidden="true"></i>
						<span class="about-social-text">
							<strong>{social.label}</strong>
							<span>{social.text}</span>
						</span>
					</a>
				{/each}
			</div>
		</article>
	</div>

	<Wave variant="dark" />
</main>

<Footer />

<style>
	.about-hero {
		padding-bottom: 2em;
	}

	.about-container {
		display: flex;
		flex-flow: column;
		width: min(100%, 900px);
		max-width: 100%;
		margin: 0 auto;
		padding: 2em 1em;
		gap: 1.5em;
		box-sizing: border-box;
	}

	.about-container .about-card {
		flex: 0 0 auto;
		width: 100%;
		margin: 0;
		align-items: stretch;
		box-sizing: border-box;
	}

	.about-heading {
		margin: 0 0 0.75em;
		font-size: 1.5em;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.about-bio {
		display: flex;
		flex-flow: row wrap;
		gap: 1.5em;
		align-items: center;
		width: 100%;
	}

	.about-avatar {
		width: 160px;
		height: 160px;
		flex: 0 0 160px;
		border-radius: 50%;
		object-fit: cover;
		border: 3px solid var(--card_border);
	}

	.about-bio-text {
		flex: 1 1 260px;
		min-width: 0;
	}

	.about-paragraph {
		margin: 0.5em 0;
		text-align: justify;
		overflow-wrap: anywhere;
	}

	.about-lead {
		margin: 0.75em 0 0.25em;
		font-weight: 600;
		color: var(--secondarycolor);
		text-align: left;
	}

	.about-langs {
		display: flex;
		flex-flow: row wrap;
		gap: 0.75em 1.25em;
		justify-content: flex-start;
		margin: 0.25em 0 0;
	}

	.about-chips {
		display: flex;
		flex-flow: row wrap;
		gap: 0.5em;
		list-style: none;
		padding: 0;
		margin: 0.5em 0 0;
		justify-content: flex-start;
	}

	.about-chip {
		padding: 0.25em 0.85em;
		border-radius: 999px;
		border: 1px solid var(--card_border);
		background: #eaf7ef;
		color: var(--nav_background);
		font-size: 0.9em;
		font-weight: 600;
		line-height: 1.4;
		white-space: nowrap;
	}

	.about-timeline {
		display: flex;
		flex-flow: column;
		gap: 1em;
		list-style: none;
		padding: 0;
		margin: 0;
		width: 100%;
	}

	.timeline-item {
		display: flex;
		flex-flow: row nowrap;
		gap: 1em;
		align-items: flex-start;
		padding: 0.9em 1em;
		border: 1px solid var(--card_border);
		border-left: 4px solid var(--heart);
		border-radius: 0.75em;
		background: #f9fdfb;
		text-align: left;
		transition: 0.2s;
	}

	.timeline-item:hover,
	.timeline-item:focus-within {
		border-color: var(--heart);
		box-shadow: 0 4px 18px 0 #00000014;
	}

	.timeline-year {
		flex: 0 0 auto;
		padding: 0.2em 0.6em;
		border-radius: 0.5em;
		background: #eaf7ef;
		color: var(--nav_background);
		font-size: 0.9em;
		font-weight: 700;
		line-height: 1.4;
	}

	.timeline-body {
		flex: 1 1 auto;
		min-width: 0;
	}

	.timeline-title {
		margin: 0 0 0.25em;
		font-size: 1.15em;
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.timeline-title a {
		color: var(--nav_background);
	}

	.timeline-title a:hover,
	.timeline-title a:focus-visible {
		color: var(--linkhover);
	}

	.timeline-summary {
		margin: 0;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.timeline-extra {
		margin: 0.35em 0 0;
		font-size: 0.9em;
	}

	.about-socials {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1em;
		width: 100%;
	}

	.about-social {
		display: flex;
		align-items: center;
		gap: 0.75em;
		padding: 0.75em 1em;
		border: 1px solid var(--card_border);
		border-radius: 0.75em;
		color: var(--nav_background);
		text-align: left;
		text-decoration: none;
		transition: 0.2s;
		overflow-wrap: anywhere;
	}

	.about-social:hover,
	.about-social:focus-visible {
		color: var(--linkhover);
		border-color: var(--heart);
		box-shadow: 0 4px 18px 0 #00000014;
		text-decoration: none;
	}

	.about-social i {
		flex: 0 0 auto;
		width: 1.5em;
		font-size: 1.2em;
		text-align: center;
	}

	.about-social-text {
		display: flex;
		flex-flow: column;
		min-width: 0;
	}

	.about-social-text strong {
		font-weight: 700;
	}

	.about-social-text span {
		font-size: 0.9em;
		color: var(--secondarycolor);
	}

	@media only screen and (max-width: 885px) {
		.about-container {
			padding: 1.5em 0.75em;
		}

		.about-bio {
			flex-flow: column;
			gap: 1em;
		}

		.about-avatar {
			width: 200px;
			height: 200px;
			flex: 0 0 auto;
			margin: 0 auto;
		}

		.about-bio-text {
			flex: 0 0 auto;
			width: 100%;
		}

		.about-paragraph {
			text-align: left;
		}

		.timeline-item {
			flex-flow: column;
			gap: 0.5em;
		}

		.about-socials {
			grid-template-columns: 1fr;
		}
	}
</style>
