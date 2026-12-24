<script lang="ts">
	import { onMount } from 'svelte';
	import { getProjects } from '#lib/api';
	import { peekProjects } from '#lib/dataCache';
	import type { Project } from '#lib/types';
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import ProjectCard from '#lib/components/ProjectCard.svelte';
	import Footer from '#lib/components/Footer.svelte';

	let projects = $state<Project[]>(peekProjects());

	async function loadProjects() {
		try {
			projects = await getProjects();
		} catch (error) {
			console.error('Failed to load projects', error);
		}
	}

	onMount(() => {
		void loadProjects();
	});
</script>

<svelte:head>
	<title>Projects | Wokis</title>
	<meta
		name="description"
		content="Explore the projects Wokis has worked on over the years, from backend systems and applications to frontend solutions."
	/>
</svelte:head>

<Nav />

<main>
	<header>
		<section id="header-projects">
			<h1 class="center">Projects</h1>
			<p>These are some of the projects I've worked on over the years.</p>
		</section>
	</header>
	<Wave variant="green" />

	<div id="ulProjects" class="projects">
		{#each projects as project (project.id)}
			<ProjectCard {project} />
		{/each}
	</div>
	<Wave variant="dark" />
</main>

<Footer />
