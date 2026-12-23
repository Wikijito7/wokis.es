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
	:global(::view-transition-old(root)) {
		animation: 180ms ease-out both page-fade-out;
	}

	:global(::view-transition-new(root)) {
		animation: 180ms ease-out both page-fade-in;
	}

	@keyframes page-fade-out {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}

	@keyframes page-fade-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(::view-transition-old(root)),
		:global(::view-transition-new(root)) {
			animation: none;
		}
	}
</style>
