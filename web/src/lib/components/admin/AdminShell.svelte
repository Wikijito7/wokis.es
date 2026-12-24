<script lang="ts">
	import type { Snippet } from 'svelte';
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import Footer from '#lib/components/Footer.svelte';

	let {
		title,
		subtitle = '',
		children
	}: {
		title: string;
		subtitle?: string;
		children: Snippet;
	} = $props();
</script>

<Nav />
<main>
	<header>
		<section id="header-projects" class="admin-hero">
			<h1>{title}</h1>
			{#if subtitle}<p class="admin-subtitle">{subtitle}</p>{/if}
		</section>
	</header>
	<Wave variant="green" />
	<section class="admin-panel">{@render children()}</section>
	<Wave variant="dark" />
</main>
<Footer />
