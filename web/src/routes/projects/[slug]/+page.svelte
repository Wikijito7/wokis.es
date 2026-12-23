<script lang="ts">
	import { page } from '$app/state';
	import { ApiError, getProject, getProjects } from '#lib/api';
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
	let moreProjects = $state<Project[]>([]);

	const slug = $derived(page.params.slug ?? '');

	const fallbackSegments = $derived<DescriptionSegment[]>(
		project ? (project.longDescription?.length ? project.longDescription : project.description) : []
	);

	const metaSegments = $derived.by<DescriptionSegment[]>(() => {
		if (!project) return [];
		for (const block of project.sections) {
			if (block.type === 'paragraph' && block.segments.length > 0) return block.segments;
		}
		return fallbackSegments;
	});

	const metaDescription = $derived(
		toPlainText(metaSegments).slice(0, 160) || 'Project details from Wokis.'
	);

	const pageTitle = $derived(project ? `${project.title} | Wokis` : 'Project details | Wokis');

	const hasMeta = $derived(
		project !== null && (project.year != null || project.tags.length > 0)
	);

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

	let projectRequestId = 0;

	async function loadMoreProjects(targetSlug: string, requestId: number) {
		try {
			const all = await getProjects();
			if (requestId !== projectRequestId || targetSlug !== slug) return;
			moreProjects = all
				.filter((other) => other.visible && other.slug !== targetSlug)
				.slice(0, 3);
		} catch (err) {
			console.error('Failed to load more projects', err);
		}
	}

	async function loadProject(targetSlug: string) {
		const requestId = ++projectRequestId;
		loading = true;
		error = '';
		notFound = false;
		project = null;
		moreProjects = [];

		if (!targetSlug) {
			notFound = true;
			loading = false;
			return;
		}

		try {
			const loaded = await getProject(targetSlug);
			if (requestId !== projectRequestId || targetSlug !== slug) return;
			project = loaded;
			void loadMoreProjects(targetSlug, requestId);
		} catch (err) {
			if (requestId !== projectRequestId || targetSlug !== slug) return;
			if (err instanceof ApiError && err.status === 404) {
				notFound = true;
			} else {
				error = errorMessage(err);
				console.error('Failed to load project', err);
			}
		} finally {
			if (requestId === projectRequestId && targetSlug === slug) {
				loading = false;
			}
		}
	}

	$effect(() => {
		const requestedSlug = slug;
		void loadProject(requestedSlug);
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
			{#if hasMeta && project}
				<div class="detail-meta detail-hero-meta">
					{#if project.year != null}
						<span class="detail-badge">{project.year}</span>
					{/if}
					{#each project.tags as tag, index (index)}
						<span class="detail-badge">{tag}</span>
					{/each}
				</div>
			{/if}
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
					{#if hasMeta}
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

				{#if project.sections.length > 0}
					<div class="detail-content">
						{#each project.sections as block, index (index)}
							{#if block.type === 'heading'}
								<h2 class="detail-heading">{block.text}</h2>
							{:else if block.type === 'paragraph'}
								<p class="detail-paragraph">
									<DescriptionSegments segments={block.segments} />
								</p>
							{:else if block.type === 'image'}
								<figure class="detail-figure">
									<img
										class="detail-block-image"
										src={block.image}
										alt={block.alt}
										loading="lazy"
									/>
									{#if block.caption?.trim()}
										<figcaption class="detail-caption">{block.caption.trim()}</figcaption>
									{/if}
								</figure>
							{:else if block.type === 'quote'}
								<blockquote class="detail-quote">
									<p>{block.text}</p>
									{#if block.attribution?.trim()}
										<cite>{block.attribution.trim()}</cite>
									{/if}
								</blockquote>
							{/if}
						{/each}
					</div>
				{:else if fallbackSegments.length > 0}
					<p class="text-project">
						<DescriptionSegments segments={fallbackSegments} />
					</p>
				{/if}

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

			{#if moreProjects.length > 0}
				<section class="detail-more" aria-labelledby="more-projects-heading">
					<h2 id="more-projects-heading" class="detail-heading">More projects</h2>
					<div class="detail-more-list">
						{#each moreProjects as other, index (index)}
							<a class="detail-more-link" href={'/projects/' + encodeURIComponent(other.slug)}>
								{#if other.image}
									<img src={other.image} alt={other.imageAlt} loading="lazy" />
								{/if}
								<span>{other.title}</span>
							</a>
						{/each}
					</div>
				</section>
			{/if}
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
		margin: 0 0 0.75em;
	}

	.detail-hero-meta {
		justify-content: center;
		margin-bottom: 1em;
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

	.detail-content {
		width: 100%;
		text-align: left;
	}

	.detail-heading {
		margin: 1.2em 0 0.4em;
		font-size: 1.35em;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.detail-content .detail-heading:first-child {
		margin-top: 0.25em;
	}

	.detail-paragraph {
		margin: 0.6em 0;
		text-align: justify;
		overflow-wrap: anywhere;
	}

	.detail-figure {
		margin: 1.25em 0;
		display: flex;
		flex-flow: column;
		align-items: center;
	}

	.detail-block-image {
		display: block;
		width: 100%;
		max-width: 100%;
		height: auto;
		border-radius: 0.75em;
		border: 1px solid var(--card_border);
		object-fit: cover;
	}

	.detail-caption {
		margin-top: 0.5em;
		font-size: 0.9em;
		color: var(--secondarycolor);
		text-align: center;
		overflow-wrap: anywhere;
	}

	.detail-quote {
		margin: 1.25em 0;
		padding: 0.75em 1.25em;
		border-left: 4px solid var(--heart);
		border-radius: 0 0.5em 0.5em 0;
		background: #f4f9f6;
		color: #1b1f24;
		text-align: left;
	}

	.detail-quote p {
		margin: 0;
		font-style: italic;
		overflow-wrap: anywhere;
	}

	.detail-quote cite {
		display: block;
		margin-top: 0.5em;
		font-size: 0.9em;
		font-style: normal;
		color: var(--secondarycolor);
		overflow-wrap: anywhere;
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

	.detail-more {
		display: flex;
		flex-flow: column;
		width: 100%;
		margin: 0 0 2em;
	}

	.detail-more .detail-heading {
		margin-top: 0;
	}

	.detail-more-list {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1em;
		width: 100%;
	}

	.detail-more-link {
		display: flex;
		align-items: center;
		gap: 0.75em;
		padding: 0.6em 0.8em;
		border: 1px solid var(--card_border);
		border-radius: 0.75em;
		text-decoration: none;
		color: inherit;
		font-weight: 600;
		transition: 0.2s;
		overflow-wrap: anywhere;
	}

	.detail-more-link:hover,
	.detail-more-link:focus-visible {
		color: var(--nav_background);
		border-color: var(--heart);
		box-shadow: 0 4px 18px 0 #00000014;
	}

	.detail-more-link img {
		width: 3em;
		height: 3em;
		flex: 0 0 3em;
		border-radius: 50%;
		object-fit: cover;
		border: 1px solid var(--card_border);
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

		.detail-paragraph {
			text-align: left;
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

		.detail-more-list {
			grid-template-columns: 1fr;
		}
	}
</style>
