<script lang="ts">
	import type { Project } from '#lib/types';
	import DescriptionSegments from './DescriptionSegments.svelte';
	import LangDot from './LangDot.svelte';
	import LinkRow from './LinkRow.svelte';

	let { project, displayTitle }: { project: Project; displayTitle?: string } = $props();
</script>

<div class="col project">
	<div class="row-project image-header">
		{#if project.image}
			<img src={project.image} alt={project.imageAlt}>
		{/if}
		<p class="title-project">{displayTitle ?? project.title}</p>
	</div>

	<p class="text-project">
		<DescriptionSegments segments={project.description} />
	</p>

	<div class="row-project langs">
		{#each project.languages as language, index (index)}
			<LangDot label={language.label} className={language.className} />
		{/each}
	</div>
	{#each project.links as link, index (index)}
		<LinkRow href={link.href} label={link.label} />
	{/each}
</div>
