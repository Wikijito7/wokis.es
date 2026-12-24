<script lang="ts">
	import { page } from '$app/state';
	import Nav from '#lib/components/Nav.svelte';
	import Footer from '#lib/components/Footer.svelte';

	const isNotFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{page.status} | Wokis</title>
	<meta name="description" content="Error page for Wokis." />
</svelte:head>

<div class="error-page">
	<Nav />

	<main>
		<div class="error-hero">
			<div class="error-container">
				<div class="error-copy">
					<h1 class="error-heading">
						{isNotFound ? 'Page not found' : 'Something went wrong'}
					</h1>
					<p class="hero-line">
						{isNotFound
							? 'The page you were looking for is not around here.'
							: 'Something broke on my side.'}
					</p>
					<p class="error-code">Error HTTP {page.status}, {page.error?.message ?? 'Unknown error'}.</p>
					<p class="error-links">
						<a href="/">Back to the home page</a>
						<span>or</span>
						<a href="/projects">browse the projects</a>
					</p>
				</div>

				{#if isNotFound}
					<div class="error-art">
						<svg width="380" height="380" viewBox="0 0 320 320" role="img" aria-label="Tiny Font Awesome cat silhouette sitting inside a bright crescent moon with white eye dots, green nose, whiskers, three stars and a small rocket">
							<!-- three stars -->
							<path d="M252 58 L257 73 L272 78 L257 83 L252 98 L247 83 L232 78 L247 73 Z" fill="#1b1f24"/>
							<circle cx="84" cy="66" r="5" fill="#01b05b"/>
							<circle cx="272" cy="236" r="4" fill="#1b1f24"/>
							<!-- small rocket, right side clear of sparkle and cat -->
							<g transform="translate(278 140) rotate(45) scale(0.85)">
								<path d="M-5 26 L0 42 L5 26 Z" fill="#01b05b"/>
								<path d="M-12 12 L-24 26 L-12 24 Z" fill="#01b05b"/>
								<path d="M12 12 L24 26 L12 24 Z" fill="#01b05b"/>
								<path d="M0 -26 C9 -16 12 -2 12 10 L12 24 L-12 24 L-12 10 C-12 -2 -9 -16 0 -26 Z" fill="#1b1f24"/>
								<circle cx="0" cy="-2" r="5.5" fill="#fdfdfd"/>
							</g>
							<!-- crescent moon -->
							<path d="M173.87 60.99 A100 100 0 1 0 247.55 208.30 A84 84 0 1 1 173.87 60.99 Z" fill="#01b05b"/>
							<!--! Font Awesome Free 6.7.2 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc. -->
							<!-- real FA 6.7.2 solid cat path, viewBox 0 0 576 512, source https://raw.githubusercontent.com/FortAwesome/Font-Awesome/6.x/svgs/solid/cat.svg; transform translate(144 138) scale(0.18) places the same cat smaller, low inside the crescent hollow on the inner rim -->
							<g transform="translate(144 138) scale(0.18)" fill="#1b1f24">
								<path d="M320 192l17.1 0c22.1 38.3 63.5 64 110.9 64c11 0 21.8-1.4 32-4l0 4 0 32 0 192c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-140.8L280 448l56 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-144 0c-53 0-96-43-96-96l0-223.5c0-16.1-12-29.8-28-31.8l-7.9-1c-17.5-2.2-30-18.2-27.8-35.7s18.2-30 35.7-27.8l7.9 1c48 6 84.1 46.8 84.1 95.3l0 85.3c34.4-51.7 93.2-85.8 160-85.8zm160 26.5s0 0 0 0c-10 3.5-20.8 5.5-32 5.5c-28.4 0-54-12.4-71.6-32c0 0 0 0 0 0c-3.7-4.1-7-8.5-9.9-13.2C357.3 164 352 146.6 352 128c0 0 0 0 0 0l0-96 0-20 0-1.3C352 4.8 356.7 .1 362.6 0l.2 0c3.3 0 6.4 1.6 8.4 4.2c0 0 0 0 0 .1L384 21.3l27.2 36.3L416 64l64 0 4.8-6.4L512 21.3 524.8 4.3c0 0 0 0 0-.1c2-2.6 5.1-4.2 8.4-4.2l.2 0C539.3 .1 544 4.8 544 10.7l0 1.3 0 20 0 96c0 17.3-4.6 33.6-12.6 47.6c-11.3 19.8-29.6 35.2-51.4 42.9zM432 128a16 16 0 1 0 -32 0 16 16 0 1 0 32 0zm48 16a16 16 0 1 0 0-32 16 16 0 1 0 0 32z"/>
							</g>
							<!-- wokis overlays aligned to the FA6 eye cut-outs (416,128) and (480,128) mapped through translate(144 138) scale(0.18): (218.88,161.04) and (230.40,161.04) -->
							<circle cx="218.9" cy="161" r="2.9" fill="#fdfdfd"/>
							<circle cx="230.4" cy="161" r="2.9" fill="#fdfdfd"/>
							<!-- small green triangle nose on the FA6 muzzle, FA6 (448,160) mapped to (224.64,166.80) -->
							<path d="M223.2 165.8 L226.1 165.8 L224.6 168 Z" fill="#01b05b"/>
							<!-- thin whiskers scaled with the smaller head, FA6 cheek coords mapped through the same transform -->
							<path d="M212.8 164.4 Q208.9 162.8 204.4 162.1" fill="none" stroke="#1b1f24" stroke-width="0.8" stroke-linecap="round"/>
							<path d="M212.8 166.9 Q208.9 168.2 203.8 168.9" fill="none" stroke="#1b1f24" stroke-width="0.8" stroke-linecap="round"/>
							<path d="M237.2 164.4 Q241.7 162.8 245.6 162.1" fill="none" stroke="#1b1f24" stroke-width="0.8" stroke-linecap="round"/>
							<path d="M237.2 166.9 Q241.7 168.2 246.2 168.9" fill="none" stroke="#1b1f24" stroke-width="0.8" stroke-linecap="round"/>
						</svg>
					</div>
				{/if}
			</div>
		</div>
	</main>

	<Footer />
</div>

<style>
	.error-page {
		min-height: 100vh;
		display: flex;
		flex-flow: column;
	}

	main {
		--paper: #fdfdfd;
		background: var(--paper);
		flex: 1;
		display: flex;
		flex-flow: column;
		justify-content: center;
	}

	.error-hero {
		margin: 0 auto;
		width: min(100%, 1200px);
		padding: 0;
		box-sizing: border-box;
		text-align: left;
	}

	.error-hero .hero-line {
		margin: 0 0 0.9em;
		font-size: 1.15em;
		line-height: 1.7;
		color: var(--error-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.error-container {
		--error-text: #1b1f24;
		width: 100%;
		max-width: 1120px;
		margin: 0 auto;
		padding: 2em 1.5em 3em;
		display: flex;
		flex-flow: row wrap;
		align-items: center;
		justify-content: center;
		gap: 2em 3em;
		box-sizing: border-box;
		text-align: left;
	}

	.error-copy {
		flex: 1 1 320px;
		min-width: 0;
	}

	.error-heading {
		margin: 0 0 0.75em;
		padding-bottom: 0.35em;
		border-bottom: 1px solid var(--card_border);
		font-size: 2em;
		line-height: 1.25;
		font-weight: 700;
		color: var(--nav_background);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.error-copy p {
		margin: 0 0 0.9em;
		font-size: 1.15em;
		line-height: 1.7;
		color: var(--error-text);
		text-align: left;
		overflow-wrap: anywhere;
	}

	.error-copy .error-code {
		font-size: 1em;
	}

	.error-copy .error-links {
		margin-bottom: 0;
		display: flex;
		flex-flow: row wrap;
		align-items: baseline;
		gap: 0.35em 0.6em;
	}

	.error-links a {
		color: var(--nav_background);
		text-decoration: none;
	}

	.error-links a:hover,
	.error-links a:focus-visible {
		color: var(--nav_background);
		text-decoration: underline;
	}

	.error-art {
		flex: 0 1 auto;
		margin: 0 auto;
	}

	.error-art svg {
		display: block;
		width: 320px;
		height: auto;
		max-width: 100%;
	}

	@media only screen and (max-width: 885px) {
		:global(:root) {
			--width: 90%;
		}

		.error-hero {
			margin: auto;
			width: var(--width);
			padding: 0;
		}

		.error-copy h1,
		.error-hero .hero-line {
			width: 100%;
			margin: 0.5em auto;
		}

		.error-container {
			padding: 2em 0 2.5em;
			gap: 1.75em;
		}

		.error-copy {
			flex: 0 1 auto;
			width: var(--width);
			margin: auto;
		}

		.error-art {
			width: var(--width);
			margin: auto;
		}

		.error-heading {
			font-size: 1.75em;
		}

		.error-art svg {
			width: 240px;
		}
	}
</style>
