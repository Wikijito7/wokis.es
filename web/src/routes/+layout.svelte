<script lang="ts">
	import { onNavigate } from '$app/navigation';

	let { children } = $props();

	const prefersReducedMotion = () =>
		typeof window !== 'undefined' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	onNavigate((navigation) => {
		if (
			typeof document.startViewTransition !== 'function' ||
			prefersReducedMotion()
		) {
			return;
		}

		return new Promise<void>((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete.catch(() => {});
			});
		});
	});
</script>

{@render children()}

<style>
	/* Fade the incoming snapshot in; the old snapshot cuts out immediately so
	   there is never a blank/white flash between navigations. */
	:global(::view-transition-new(root)) {
		animation: 220ms ease-out both page-fade-in;
	}

	@keyframes page-fade-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(::view-transition-old(root)),
		:global(::view-transition-new(root)) {
			animation: none;
		}
	}
</style>
