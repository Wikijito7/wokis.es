<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { ApiError, getProject } from '#lib/api';
	import type { DescriptionSegment, Project } from '#lib/types';
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import DescriptionSegments from '#lib/components/DescriptionSegments.svelte';
	import LangDot from '#lib/components/LangDot.svelte';
	import LinkRow from '#lib/components/LinkRow.svelte';

	let project = $state<Project | null>(null);
	let loading = $state(true);
	let error = $state('');
	let notFound = $state(false);

	const slug = $derived(page.params.slug ?? '');

	const descriptionSegments = $derived<DescriptionSegment[]>(
		project ? (project.longDescription?.length ? project.longDescription : project.description) : []
	);

	const metaDescription = $derived(
		toPlainText(descriptionSegments).slice(0, 160) || 'Project details from Wokis.'
	);

	const pageTitle = $derived(project ? `${project.title} | Wokis` : 'Project details | Wokis');

	function toPlainText(segments: DescriptionSegment[]): string {
		return segments
			.map((segment) => (segment.type === 'text' ? segment.text : segment.label))
			.join(' ')
			.replace(/\s+/g, ' ')
			.trim();
	}

	function errorMessage(err: unknown): string {
		if (err instanceof Error && err.message) return err.message;
		return 'Unexpected error';
	}

	async function loadProject(targetSlug: string) {
		loading = true;
		error = '';
		notFound = false;
		project = null;

		if (!targetSlug) {
			notFound = true;
			loading = false;
			return;
		}

		try {
			project = await getProject(targetSlug);
		} catch (err) {
			if (err instanceof ApiError && err.status === 404) {
				notFound = true;
			} else {
				error = errorMessage(err);
				console.error('Failed to load project', err);
			}
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadProject(slug);
	});
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={metaDescription} />
</svelte:head>

<Nav />

<main>
	<header>
		<section id="header-projects" class="detail-hero">
			<h1 class="center">{project?.title ?? 'Project'}</h1>
			<p class="subtitle">Project details</p>
		</section>
	</header>
	<Wave variant="green" />

	<div class="detail-container">
		{#if loading}
			<section class="detail-state" aria-live="polite">
				<p class="text-project">Loading project…</p>
			</section>
		{:else if notFound}
			<section class="detail-state" aria-live="polite">
				<p class="text-project">
					This project could not be found. It may have been removed or the link may be incorrect.
				</p>
				<a class="detail-back" href="/projects">← Back to projects</a>
			</section>
		{:else if error}
			<section class="detail-state" aria-live="polite">
				<p class="text-project">Something went wrong while loading this project: {error}</p>
				<a class="detail-back" href="/projects">← Back to projects</a>
			</section>
		{:else if project}
			<article class="col project detail-card">
				<div class="row-project detail-intro">
					{#if project.image}
						<img src={project.image} alt={project.imageAlt} />
					{/if}
					{#if project.year != null || project.tags.length > 0}
						<div class="detail-meta">
							{#if project.year != null}
								<span class="detail-badge">{project.year}</span>
							{/if}
							{#each project.tags as tag, index (index)}
								<span class="detail-badge">{tag}</span>
							{/each}
						</div>
					{/if}
				</div>

				<p class="text-project">
					<DescriptionSegments segments={descriptionSegments} />
				</p>

				{#if project.gallery.length > 0}
					<div class="detail-gallery">
						{#each project.gallery as image, index (index)}
							<img src={image.image} alt={image.alt} loading="lazy" />
						{/each}
					</div>
				{/if}

				{#if project.languages.length > 0}
					<div class="row-project langs">
						{#each project.languages as language, index (index)}
							<LangDot label={language.label} className={language.className} />
						{/each}
					</div>
				{/if}

				{#if project.links.length > 0}
					<div class="detail-links">
						{#each project.links as link, index (index)}
							<LinkRow href={link.href} label={link.label} />
						{/each}
					</div>
				{/if}

				<a class="detail-back" href="/projects">← Back to projects</a>
			</article>
		{/if}
	</div>
	<Wave variant="dark" />
</main>

<Footer />

<style>
	.detail-hero {
		display: flex;
		flex-flow: column;
		align-items: center;
		color: white;
	}

	.detail-hero h1 {
		width: 100%;
		text-align: center;
		margin: 0.5em 0;
		font-size: 2.5em;
		color: white;
		overflow-wrap: anywhere;
	}

	.detail-hero .subtitle {
		margin: 0 0 1em;
	}

	.detail-container {
		display: flex;
		flex-flow: column;
		align-items: center;
		width: min(100%, 900px);
		max-width: 100%;
		margin: 0 auto;
		padding: 2em 1em;
		box-sizing: border-box;
	}

	.detail-state {
		display: flex;
		flex-flow: column;
		align-items: center;
		width: 100%;
		margin: 1em auto 3em;
	}

	.detail-card {
		width: 100%;
		flex: 1 1 auto;
		box-sizing: border-box;
		margin: 0 0 2em;
	}

	.detail-intro {
		margin: 0 0 1em;
	}

	.detail-meta {
		display: flex;
		flex-flow: row wrap;
		gap: 0.5em;
		align-items: center;
	}

	.row-project img + .detail-meta {
		margin-left: 1em;
	}

	.detail-badge {
		display: inline-block;
		padding: 0.25em 0.8em;
		border-radius: 999px;
		border: 1px solid var(--card_border);
		background: #eaf7ef;
		color: var(--nav_background);
		font-size: 0.85em;
		font-weight: 600;
		line-height: 1.4;
		white-space: nowrap;
	}

	.detail-gallery {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 1em;
		width: 100%;
		margin: 1em 0;
	}

	.detail-gallery img {
		display: block;
		width: 100%;
		height: 180px;
		object-fit: cover;
		border-radius: 0.75em;
		border: 1px solid var(--card_border);
	}

	.detail-links {
		display: flex;
		flex-direction: column;
		width: 100%;
	}

	.detail-back {
		display: inline-block;
		margin-top: 1em;
		font-weight: 600;
	}

	.detail-card .detail-back {
		align-self: flex-start;
		margin-left: 0.5em;
	}

	@media only screen and (max-width: 885px) {
		.detail-container {
			width: 92%;
			padding: 1em 0;
		}

		.detail-intro {
			justify-content: center;
		}

		.row-project img + .detail-meta {
			margin-left: 0;
		}

		.detail-meta {
			justify-content: center;
			width: 100%;
			margin-top: 0.5em;
		}

		.detail-gallery {
			grid-template-columns: 1fr;
		}

		.detail-gallery img {
			height: auto;
			max-height: 260px;
		}

		.detail-card .detail-back {
			align-self: center;
			margin-left: 0;
		}
	}
</style>
