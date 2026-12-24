<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import { ApiError, getProject, getProjects } from '#lib/api';
	import { peekMoreProjects, peekProject } from '#lib/dataCache';
	import type { DescriptionSegment, Project } from '#lib/types';
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import DescriptionSegments from '#lib/components/DescriptionSegments.svelte';
	import LangDot from '#lib/components/LangDot.svelte';

	const STATIC_IMAGE_DIMENSIONS: Record<string, { width: number; height: number }> = {
		'/img/projectfinance.png': { width: 192, height: 192 },
		'/img/icon-512.png': { width: 512, height: 512 },
		'/img/icon-192.png': { width: 192, height: 192 },
		'/img/pa.png': { width: 100, height: 100 },
		'/img/ccc.png': { width: 231, height: 100 },
		'/img/anytime.png': { width: 384, height: 128 },
		'/img/keepit.png': { width: 100, height: 100 }
	};

	function imageSize(src: string): { width: number; height: number } | undefined {
		return STATIC_IMAGE_DIMENSIONS[src];
	}

	const slug = $derived(page.params.slug ?? '');

	let project = $state<Project | null>(untrack(() => peekProject(slug)));
	let loading = $state(untrack(() => peekProject(slug) === null));
	let error = $state('');
	let notFound = $state(false);
	let moreProjects = $state<Project[]>(untrack(() => peekMoreProjects(slug)));
	let activeImage = $state(0);
	let lightboxOpen = $state(false);
	let lightboxEl = $state<HTMLDivElement | null>(null);
	let closeButton = $state<HTMLButtonElement | null>(null);
	let lightboxTrigger = $state<HTMLElement | null>(null);

	async function openLightbox(index: number, event?: Event) {
		lightboxTrigger =
			event?.currentTarget instanceof HTMLElement
				? event.currentTarget
				: document.activeElement instanceof HTMLElement
					? document.activeElement
					: null;
		activeImage = index;
		lightboxOpen = true;
		await tick();
		closeButton?.focus();
	}

	function closeLightbox() {
		lightboxOpen = false;
		lightboxTrigger?.focus();
		lightboxTrigger = null;
	}

	function showPrevious() {
		activeImage = Math.max(0, activeImage - 1);
	}

	function showNext() {
		activeImage = Math.min((project?.gallery.length ?? 1) - 1, activeImage + 1);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!lightboxOpen) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			closeLightbox();
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			showPrevious();
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			showNext();
		} else if (event.key === 'Tab') {
			const focusable = Array.from(
				lightboxEl?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []
			);
			const first = focusable[0];
			const last = focusable[focusable.length - 1];
			if (!first || !last) return;
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		}
	}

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

	function techHint(other: Project): string {
		return [...other.languages.map((language) => language.label), ...other.tags]
			.filter((label, i, list) => label.trim().length > 0 && list.indexOf(label) === i)
			.join(', ');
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
		const cached = peekProject(targetSlug);
		project = cached;
		loading = cached === null;
		error = '';
		notFound = false;
		moreProjects = peekMoreProjects(targetSlug);
		activeImage = 0;
		lightboxOpen = false;
		untrack(() => {
			if (lightboxTrigger?.isConnected) lightboxTrigger.focus();
			lightboxTrigger = null;
		});

		if (!targetSlug) {
			notFound = true;
			loading = false;
			return;
		}

		try {
			const loaded = await getProject(targetSlug);
			if (requestId !== projectRequestId || targetSlug !== slug) return;
			activeImage = 0;
			lightboxOpen = false;
			untrack(() => {
				if (lightboxTrigger?.isConnected) lightboxTrigger.focus();
				lightboxTrigger = null;
			});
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

<svelte:window onkeydown={handleKeydown} />

<Nav />

<main>
	<header>
		<div class="hero">
			{#if project?.image}
				<img class="avatar" src={project.image} alt={project.imageAlt} />
			{/if}
			<div class="hero-text">
				<h1>{project?.title ?? 'Project'}</h1>
				<p class="hero-line">
					{#if project && project.description.length > 0}
						<DescriptionSegments segments={project.description} />
					{:else}
						Project details
					{/if}
				</p>
			</div>
		</div>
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
			<article class="detail-article">
				{#if project.sections.length > 0}
					<section class="detail-section">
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
											width={imageSize(block.image)?.width}
											height={imageSize(block.image)?.height}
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
					</section>
				{:else if fallbackSegments.length > 0}
					<section class="detail-section">
						<p class="text-project detail-paragraph">
							<DescriptionSegments segments={fallbackSegments} />
						</p>
					</section>
				{/if}

				{#if project.gallery.length > 0}
					<section class="detail-section detail-gallery-section">
						<h2 class="detail-heading">Gallery</h2>
						<div class="detail-gallery-strip" role="group" aria-label="Project images">
							{#each project.gallery as image, index (index)}
								<button
									type="button"
									class="detail-gallery-item"
									aria-label={`Open screenshot ${index + 1} of ${project.gallery.length}`}
									onclick={(event) => openLightbox(index, event)}
								>
									<img
										class="detail-gallery-shot"
										src={image.image}
										alt={image.alt || 'Project screenshot'}
										width={imageSize(image.image)?.width}
										height={imageSize(image.image)?.height}
									/>
								</button>
							{/each}
						</div>
					</section>
				{/if}

				{#if hasMeta || project.languages.length > 0}
					<section class="detail-section">
						<h2 class="detail-heading">Details</h2>
						<ul class="detail-facts">
							{#if project.year != null}
								<li class="detail-row">
									<span class="detail-label">Year</span>
									<span class="detail-value">{project.year}</span>
								</li>
							{/if}
							{#if project.languages.length > 0}
								<li class="detail-row">
									<span class="detail-label">Languages</span>
									<div class="detail-value langs">
										{#each project.languages as language, index (index)}
											<LangDot
												label={language.label}
												className={language.className}
												color={language.color ?? undefined}
											/>
										{/each}
									</div>
								</li>
							{/if}
							{#if project.tags.length > 0}
								<li class="detail-row">
									<span class="detail-label">Tags</span>
									<span class="detail-value">{project.tags.join(', ')}</span>
								</li>
							{/if}
						</ul>
					</section>
				{/if}

				{#if project.links.length > 0}
					<section class="detail-section">
						<h2 class="detail-heading">Links</h2>
						<ul class="detail-links">
							{#each project.links as link, index (index)}
								<li class="detail-link-row">
									<a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</article>

			{#if lightboxOpen}
				<div
					class="detail-lightbox"
					role="dialog"
					aria-modal="true"
					aria-label="Gallery image"
					bind:this={lightboxEl}
				>
					<div class="detail-lightbox-bar">
						<span class="detail-lightbox-counter" aria-live="polite">
							{activeImage + 1} / {project.gallery.length}
						</span>
						<button
							type="button"
							class="detail-lightbox-close"
							aria-label="Close"
							onclick={closeLightbox}
							bind:this={closeButton}
						>
							Close
						</button>
					</div>
					<div class="detail-lightbox-nav">
						<button
							type="button"
							class="detail-lightbox-arrow"
							aria-label="Previous image"
							disabled={activeImage === 0}
							onclick={showPrevious}
						>
							‹
						</button>
						<div class="detail-lightbox-body">
							<img
								class="detail-lightbox-image"
								src={project.gallery[activeImage].image}
								alt={project.gallery[activeImage].alt || 'Project screenshot'}
							/>
						</div>
						<button
							type="button"
							class="detail-lightbox-arrow"
							aria-label="Next image"
							disabled={activeImage === project.gallery.length - 1}
							onclick={showNext}
						>
							›
						</button>
					</div>
				</div>
			{/if}

			{#if moreProjects.length > 0}
				<section class="detail-more" aria-labelledby="more-projects-heading">
					<h2 id="more-projects-heading" class="detail-heading">More projects</h2>
					<ul class="detail-more-list">
						{#each moreProjects as other, index (index)}
							<li class="detail-more-item">
								<a
									class="detail-more-link"
									href={'/projects/' + encodeURIComponent(other.slug)}
								>
									{#if other.image}
										<img
											class="detail-more-thumb"
											src={other.image}
											alt={other.imageAlt}
											loading="lazy"
										/>
									{/if}
									<span class="detail-more-title">{other.title}</span>
									{#if other.year != null}
										<span class="detail-more-meta">{other.year}</span>
									{/if}
									{#if techHint(other)}
										<span class="detail-more-meta">{techHint(other)}</span>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		{/if}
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
		height: 350px;
		object-fit: scale-down;
		margin: 0 1em;
		border: 0;
		flex: 0 0 auto;
	}

	.hero-text {
		width: 50%;
		margin: auto 0;
		min-width: 0;
		box-sizing: border-box;
		text-align: left;
	}

	header h1 {
		overflow-wrap: anywhere;
	}

	header .hero-line {
		margin: 0.5em 1em 0.5em 0;
		font-size: 1em;
		line-height: 1.5;
		color: var(--text-color);
		text-align: justify;
		overflow-wrap: anywhere;
	}

	header .hero-line :global(a) {
		color: var(--text-color);
		text-decoration: none;
	}

	header .hero-line :global(a:hover),
	header .hero-line :global(a:focus-visible) {
		color: var(--text-color);
		text-decoration: underline;
	}

	.detail-container {
		--detail-text: #1b1f24;
		width: 100%;
		max-width: 1120px;
		margin: 0 auto;
		padding: 2em 1.5em 3em;
		display: flex;
		flex-flow: column;
		gap: 2.75em;
		box-sizing: border-box;
		text-align: left;
		color: var(--detail-text);
	}

	.detail-article {
		display: flex;
		flex-flow: column;
		gap: 2.75em;
		width: 100%;
		min-width: 0;
		margin: 0;
	}

	.detail-section {
		margin: 0;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
	}

	.detail-state {
		display: flex;
		flex-flow: column;
		align-items: flex-start;
		gap: 1em;
		width: 100%;
		min-width: 0;
		margin: 0;
		text-align: left;
	}

	.detail-state .text-project {
		margin: 0;
		font-size: 1.15em;
		line-height: 1.7;
		color: var(--detail-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.detail-heading {
		margin: 0 0 1em;
		padding-bottom: 0.35em;
		font-size: 2em;
		line-height: 1.25;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.detail-content {
		width: 100%;
		min-width: 0;
		text-align: left;
	}

	.detail-content > .detail-heading:not(:first-child) {
		margin-top: 1.75em;
	}

	.detail-paragraph {
		margin: 0 0 0.9em;
		font-size: 1.15em;
		line-height: 1.7;
		color: var(--detail-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.detail-paragraph:last-child {
		margin-bottom: 0;
	}

	.detail-paragraph :global(a) {
		color: var(--nav_background);
		text-decoration: none;
	}

	.detail-paragraph :global(a:hover),
	.detail-paragraph :global(a:focus-visible) {
		color: var(--nav_background);
		text-decoration: underline;
	}

	.detail-figure {
		margin: 1.25em 0;
		display: flex;
		flex-flow: column;
		align-items: flex-start;
	}

	.detail-block-image {
		display: block;
		max-width: 100%;
		height: auto;
		border: 1px solid var(--card_border);
		border-radius: 0.75em;
	}

	.detail-caption {
		margin: 0.5em 0 0;
		font-size: 0.95em;
		line-height: 1.5;
		color: #5b6570;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.detail-quote {
		margin: 1.25em 0;
		padding: 0 0 0 1.2em;
		border-left: 2px solid var(--card_border);
		background: transparent;
		color: var(--detail-text);
		text-align: left;
	}

	.detail-quote p {
		margin: 0;
		font-size: 1.15em;
		line-height: 1.7;
		font-style: italic;
		overflow-wrap: anywhere;
	}

	.detail-quote cite {
		display: block;
		margin-top: 0.4em;
		font-size: 0.9em;
		font-style: normal;
		color: #5b6570;
		overflow-wrap: anywhere;
	}

	.detail-gallery-strip {
		display: flex;
		flex-flow: row nowrap;
		gap: 0.9em;
		overflow-x: auto;
		width: 100%;
		min-width: 0;
		padding-bottom: 0.5em;
	}

	.detail-gallery-item {
		flex: 0 0 auto;
		padding: 0;
		margin: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
	}

	.detail-gallery-shot {
		display: block;
		width: auto;
		height: auto;
		max-width: 100%;
		max-height: 24em;
		object-fit: contain;
		border: 1px solid var(--card_border);
		border-radius: 0.75em;
	}

	.detail-lightbox {
		position: fixed;
		inset: 0;
		z-index: 3;
		background: #1b1f24;
		display: flex;
		flex-flow: column;
		overflow: hidden;
	}

	.detail-lightbox-bar {
		flex: 0 0 auto;
		display: flex;
		flex-flow: row nowrap;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
		padding: 0.75em 1em;
		background: var(--nav_background);
		color: #fdfdfd;
	}

	.detail-lightbox-counter {
		font-size: 1.05em;
		line-height: 1.4;
		color: #fdfdfd;
	}

	.detail-lightbox-close {
		padding: 0.45em 0.9em;
		border: 1px solid var(--card_border);
		border-radius: 0.5em;
		background: transparent;
		color: #fdfdfd;
		font: inherit;
		line-height: 1.2;
		cursor: pointer;
	}

	.detail-lightbox-close:hover,
	.detail-lightbox-close:focus-visible {
		background: #fdfdfd;
		color: #1b1f24;
	}

	.detail-lightbox-nav {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-flow: row nowrap;
		align-items: stretch;
		gap: 0.75em;
		padding: 1em;
		box-sizing: border-box;
	}

	.detail-lightbox-arrow {
		flex: 0 0 auto;
		align-self: center;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.75em;
		height: 2.75em;
		padding: 0;
		border: 1px solid var(--card_border);
		border-radius: 0.5em;
		background: transparent;
		color: #fdfdfd;
		font: inherit;
		font-size: 1.8em;
		line-height: 1;
		cursor: pointer;
	}

	.detail-lightbox-arrow:hover,
	.detail-lightbox-arrow:focus-visible {
		background: #fdfdfd;
		color: #1b1f24;
	}

	.detail-lightbox-arrow:disabled {
		color: #9aa0a6;
		border-color: #d5dbe0;
		cursor: default;
		opacity: 0.55;
	}

	.detail-lightbox-body {
		flex: 1;
		min-height: 0;
		align-self: stretch;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1em;
	}

	.detail-lightbox-image {
		display: block;
		width: auto;
		height: auto;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}

	.detail-facts {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-flow: column;
		gap: 0.55em;
		width: 100%;
	}

	.detail-row {
		display: flex;
		flex-flow: row nowrap;
		align-items: baseline;
		gap: 0.25em 1em;
		margin: 0;
		padding: 0;
		font-size: 1.15em;
		line-height: 1.6;
		color: var(--detail-text);
		text-align: left;
	}

	.detail-label {
		flex: 0 0 6.5em;
		color: var(--nav_background);
		font-weight: 700;
	}

	.detail-value {
		flex: 1 1 auto;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.detail-value.langs {
		display: flex;
		flex-flow: row wrap;
		align-items: center;
		gap: 0.35em 1.2em;
		margin: 0;
	}

	.detail-value.langs :global(.row-langs) {
		display: inline-flex;
		flex-flow: row nowrap;
		align-items: center;
		margin-right: 0;
		color: var(--detail-text);
		font-size: 1em;
		line-height: 1.6;
	}

	.detail-value.langs :global(.row-langs p) {
		margin: 0;
		color: var(--detail-text);
		font-size: 1em;
		line-height: inherit;
	}

	.detail-value.langs :global(.circle) {
		display: inline-block;
		width: 0.75em;
		height: 0.75em;
		border-radius: 50%;
		margin-right: 0.5em;
		flex: 0 0 auto;
	}

	.detail-links {
		list-style: none;
		padding: 0;
		margin: 0;
		width: 100%;
	}

	.detail-link-row {
		margin: 0;
		padding: 0.65em 0;
		font-size: 1.1em;
		line-height: 1.6;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.detail-link-row a {
		color: var(--nav_background);
		text-decoration: none;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.detail-link-row a:hover,
	.detail-link-row a:focus-visible {
		color: var(--nav_background);
		text-decoration: underline;
	}

	.detail-back {
		align-self: flex-start;
		color: var(--nav_background);
		font-weight: 600;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.detail-back:hover,
	.detail-back:focus-visible {
		color: var(--nav_background);
		text-decoration: underline;
	}

	.detail-more {
		display: flex;
		flex-flow: column;
		width: 100%;
		min-width: 0;
		margin: 0;
		box-sizing: border-box;
	}

	.detail-more-list {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1em;
		width: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.detail-more-item {
		margin: 0;
		padding: 0;
		min-width: 0;
	}

	.detail-more-link {
		display: flex;
		flex-flow: column;
		align-items: center;
		gap: 0.5em;
		padding: 0.6em 0.8em;
		border: 1px solid var(--card_border);
		border-radius: 0.75em;
		color: var(--nav_background);
		text-decoration: none;
		overflow-wrap: anywhere;
		text-align: center;
		height: 100%;
		box-sizing: border-box;
	}

	.detail-more-link:hover,
	.detail-more-link:focus-visible {
		border-color: var(--heart);
		text-decoration: underline;
	}

	.detail-more-thumb {
		width: 3em;
		height: 3em;
		border-radius: 50%;
		object-fit: scale-down;
		flex: 0 0 3em;
	}

	.detail-more-title {
		font-size: 1.05em;
		font-weight: 700;
		line-height: 1.35;
		color: var(--nav_background);
		overflow-wrap: anywhere;
	}

	.detail-more-meta {
		font-size: 0.95em;
		line-height: 1.4;
		color: #1b1f24;
		opacity: 0.7;
		overflow-wrap: anywhere;
	}

	@media only screen and (max-width: 885px) {
		:global(:root) {
			--width: 90%;
		}

		header {
			padding: 5em 0 0;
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
			height: 250px;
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

		.detail-container {
			padding: 2em 0 2.5em;
			gap: 2.25em;
		}

		.detail-article {
			gap: 2.25em;
		}

		.detail-section,
		.detail-more,
		.detail-state {
			margin: auto;
			width: var(--width);
		}

		.detail-heading {
			font-size: 1.75em;
		}

		.detail-row {
			flex-flow: column;
			gap: 0.15em;
		}

		.detail-label {
			flex: 0 0 auto;
		}

		.detail-lightbox-bar,
		.detail-lightbox-nav {
			padding: 0.75em;
		}

		.detail-lightbox-nav {
			gap: 0.5em;
		}

		.detail-lightbox-arrow {
			width: 2.25em;
			height: 2.25em;
			font-size: 1.5em;
		}

		.detail-lightbox-body {
			padding: 0.5em;
		}

		.detail-more-list {
			grid-template-columns: 1fr;
		}
	}
</style>
