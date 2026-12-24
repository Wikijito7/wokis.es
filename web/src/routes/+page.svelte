<script lang="ts">
	import { onMount } from 'svelte';
	import { getProjects } from '#lib/api';
	import { peekProjects } from '#lib/dataCache';
	import type { Project } from '#lib/types';
	import Nav from '#lib/components/Nav.svelte';
	import Wave from '#lib/components/Wave.svelte';
	import ProjectCard from '#lib/components/ProjectCard.svelte';
	import Footer from '#lib/components/Footer.svelte';

	let projects = $state<Project[]>(peekProjects().filter((project) => project.featured));

	async function loadProjects() {
		try {
			const all = await getProjects();
			projects = all.filter((project) => project.featured);
		} catch (error) {
			console.error('Failed to load projects', error);
		}
	}

	onMount(() => {
		void loadProjects();
	});
</script>

<svelte:head>
	<title>Wokis - Fullstack Developer</title>
	<meta
		name="description"
		content="Portfolio of Wokis (Cristian), a fullstack developer building backend systems and applications, with frontend solutions too. Check out featured projects and get in touch."
	/>
</svelte:head>

<Nav />

<main>
	<header id="about">
		<section id="aboutme">
			<img alt="it's a me!" src="/img/me.jpg">
			<div id="header-text">
				<h1>Hi, I'm Wokis!</h1>
				<p id="aboutmetext">
					I'm Wokis! My real name is Cristian. I love cats and Space. I mostly create backend systems and applications but I can do frontend solutions
					as well. You can check my work down below! Also, you can contact me by <a href="mailto:wokis@wokis.es">email</a>.
				</p>
			</div>
		</section>
	</header>
	<Wave variant="green" />
	<h1 id="project">Projects</h1>
	<p class="subtitle">These are some of the projects I've worked on.</p>
	<div id="ulProjects">
		{#each projects as project (project.id)}
			<ProjectCard {project} displayTitle={project.featuredTitle ?? project.title} />
		{/each}

		<div class="col project">
			<div class="row-project image-header">
				<p class="title-project">Wanna see more?</p>
			</div>

			<p class="text-project">
				There are more projects to be looked at. <a href="/projects">Click here</a> to see the rest of projects or take a look at
				my Github repository.
			</p>
			<div class="row-project">
				<a href="https://github.com/Wikijito7?tab=repositories" target="_blank">Take a look at Github</a>
			</div>
			<div class="row-project">
				<a href="/projects">See more</a>
			</div>
		</div>
	</div>
	<Wave variant="dark" />
</main>

<Footer />
