<script lang="ts">
	import type { DescriptionSegment } from '#lib/types';

	let { segments }: { segments: DescriptionSegment[] } = $props();
</script>

{#each segments as segment, index (index)}
	{#if segment.type === 'text'}{segment.text}{:else}<a href={segment.href} target="_blank">{segment.label}</a>{/if}
{/each}
