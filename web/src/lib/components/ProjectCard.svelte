<script lang="ts">
	import type { Project } from '#lib/types';
	import DescriptionSegments from './DescriptionSegments.svelte';
	import LangDot from './LangDot.svelte';
	import LinkRow from './LinkRow.svelte';

	let { project, displayTitle }: { project: Project; displayTitle?: string } = $props();
</script>

<div class={'col project' + (project.slug ? ' project-clickable' : '')}>
	<div class="row-project image-header">
		{#if project.image}
			<img src={project.image} alt={project.imageAlt}>
		{/if}
		<p class="title-project">
			{#if project.slug}
				<a class="project-title-link" href={'/projects/' + encodeURIComponent(project.slug)}>{displayTitle ?? project.title}</a>
			{:else}
				{displayTitle ?? project.title}
			{/if}
		</p>
	</div>

	<p class="text-project">
		<DescriptionSegments segments={project.description} />
	</p>

	<div class="row-project langs">
		{#each project.languages as language, index (index)}
			<LangDot label={language.label} className={language.className} color={language.color} />
		{/each}
	</div>
	{#each project.links as link, index (index)}
		<LinkRow href={link.href} label={link.label} />
	{/each}
</div>

<style>
	.project {
		position: relative;
	}

	.project-clickable {
		cursor: pointer;
	}

	.project-title-link {
		color: inherit;
		text-decoration: none;
	}

	.project-title-link::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.project :global(a:not(.project-title-link)) {
		position: relative;
		z-index: 1;
	}

	.project :global(button) {
		position: relative;
		z-index: 1;
	}

	.project :global(.text-project) {
		align-self: stretch;
	}

	.project-title-link:focus-visible {
		outline: 2px solid var(--heart);
		outline-offset: 2px;
		border-radius: 0.25em;
	}

	.project-title-link:hover {
		text-decoration: none;
	}
</style>
