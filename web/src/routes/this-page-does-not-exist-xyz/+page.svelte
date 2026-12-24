<script lang="ts">
	import Nav from '#lib/components/Nav.svelte';
	import Footer from '#lib/components/Footer.svelte';
</script>

<svelte:head>
	<title>This page does not exist | Wokis</title>
	<meta name="description" content="A hidden page that says it does not exist." />
</svelte:head>

<div class="found-page">
	<Nav />

	<main>
		<div class="found-content">
			<h1>This page does not exist</h1>
			<p>Except it does. You did it. You found <span class="gold"><span>g</span><span>o</span><span>l</span><span>d</span></span>.</p>
			<p>You found the page that says otherwise. Good on you!</p>
			<a href="/">Back to the home page</a>
		</div>
	</main>

	<Footer />
</div>

<style>
	.found-page {
		min-height: 100dvh;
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

	.found-content {
		margin: 0 auto;
		width: min(100%, 1200px);
		padding: 2em 1.5em 3em;
		box-sizing: border-box;
		text-align: left;
	}

	h1 {
		margin: 0 0 0.75em;
		font-size: 2em;
		line-height: 1.25;
		font-weight: 700;
		color: var(--nav_background);
		overflow-wrap: anywhere;
	}

	p {
		margin: 0 0 0.9em;
		font-size: 1.15em;
		line-height: 1.7;
		color: #1b1f24;
		overflow-wrap: anywhere;
	}

	a {
		color: var(--nav_background);
		text-decoration: none;
	}

	a:hover,
	a:focus-visible {
		color: var(--nav_background);
		text-decoration: underline;
	}

	/* Deliberate, user-requested, scoped exception to the wokis token palette on this hidden page. */
	.gold {
		color: #b8860b;
		font-weight: 700;
	}

	.gold > span {
		display: inline-block;
		animation: letter-bounce 1.2s ease-in-out infinite;
	}

	.gold > span:nth-child(1) { animation-delay: 0s; }
	.gold > span:nth-child(2) { animation-delay: -0.15s; }
	.gold > span:nth-child(3) { animation-delay: -0.3s; }
	.gold > span:nth-child(4) { animation-delay: -0.45s; }

	@keyframes letter-bounce {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(-3px); }
	}

	@media (prefers-reduced-motion: reduce) {
		.gold > span { animation: none; }
	}

	@media only screen and (max-width: 885px) {
		:global(:root) {
			--width: 90%;
		}

		.found-content {
			margin: auto;
			width: var(--width);
		}

		h1 {
			font-size: 1.75em;
		}
	}
</style>
