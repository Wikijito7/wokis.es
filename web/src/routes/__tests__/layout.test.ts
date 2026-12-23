import { describe, expect, it } from 'vitest';
import layoutSource from '../+layout.svelte?raw';
import layoutConfigSource from '../+layout.js?raw';
import packageSource from '../../../package.json?raw';

// The transition CSS may live in the layout's <style> block or in a separate
// transitions.css; collect both so the source contract is layout-agnostic.
const transitionCssModules = import.meta.glob('../../../static/css/transitions.css', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const combinedCss = [layoutSource, ...Object.values(transitionCssModules)].join('\n');

function extractStartViewTransitionCallback(source: string): string {
	const callIndex = source.indexOf('startViewTransition');
	expect(callIndex, 'missing startViewTransition call').toBeGreaterThanOrEqual(0);

	const afterCall = source.slice(callIndex);
	const arrowIndex = afterCall.indexOf('=>');
	expect(arrowIndex, 'startViewTransition should receive a callback').toBeGreaterThanOrEqual(0);

	const openBraceOffset = afterCall.indexOf('{', arrowIndex);
	expect(openBraceOffset, 'callback should have a body').toBeGreaterThanOrEqual(0);

	let depth = 0;
	for (let i = openBraceOffset; i < afterCall.length; i++) {
		if (afterCall[i] === '{') depth++;
		else if (afterCall[i] === '}') {
			depth--;
			if (depth === 0) return afterCall.slice(openBraceOffset + 1, i);
		}
	}
	throw new Error('Unbalanced braces in startViewTransition callback');
}

function animationDeclarations(source: string): string[] {
	return Array.from(source.matchAll(/animation\s*:\s*([^;]+);/g), (match) => match[1].trim());
}

function durationsMs(declaration: string): number[] {
	return Array.from(declaration.matchAll(/(\d*\.?\d+)(ms|s)\b/g), (match) => {
		const value = Number.parseFloat(match[1]);
		return match[2] === 's' ? value * 1000 : value;
	});
}

describe('Root layout source contract', () => {
	it('imports onNavigate and renders only the children slot with no page chrome', () => {
		expect(layoutSource).toMatch(
			/import\s*\{[^}]*\bonNavigate\b[^}]*\}\s*from\s*['"]\$app\/navigation['"]/
		);
		expect(layoutSource).toMatch(/\{@render\s+children\(\)\}/);

		// The layout is a pure shell: chrome lives in the pages.
		expect(layoutSource).not.toMatch(/<(Nav|Footer|Wave|header|nav|footer)\b/);
		expect(layoutSource).not.toMatch(/<Nav\b|<Footer\b|<Wave\b/);
	});

	it('feature-detects document.startViewTransition and guards prefers-reduced-motion in JS and CSS', () => {
		// Feature detection: skip when the API is unavailable.
		expect(layoutSource).toMatch(
			/typeof\s+document\.startViewTransition\s*!==?\s*['"]function['"]|['"]startViewTransition['"]\s+in\s+document/
		);

		// JS reduced-motion guard via matchMedia.
		expect(layoutSource).toMatch(/matchMedia\(\s*['"]\(prefers-reduced-motion:\s*reduce\)['"]\s*\)/);

		// CSS reduced-motion guard with animations turned off.
		expect(combinedCss).toMatch(
			/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)\s*\{[\s\S]*?animation\s*:\s*none\s*;/
		);
	});

	it('uses the canonical non-deadlocking shape: resolve() inside the callback and awaited navigation.complete', () => {
		const callbackBody = extractStartViewTransitionCallback(layoutSource);

		const resolveIndex = callbackBody.search(/\bresolve\s*\(\s*\)\s*;/);
		expect(resolveIndex, 'resolve() must be called inside the startViewTransition callback').toBeGreaterThanOrEqual(
			0
		);

		expect(callbackBody).toMatch(/await\s+navigation\.complete\b/);
		const completeIndex = callbackBody.search(/navigation\.complete\b/);
		expect(
			resolveIndex,
			'resolve() must run before awaiting navigation.complete so the swap is not deadlocked'
		).toBeLessThan(completeIndex);

		// The returned promise from onNavigate resolves from inside the callback.
		expect(layoutSource).toMatch(/onNavigate\(/);
		expect(layoutSource).toMatch(/new\s+Promise<void>/);
	});

	it('CSS contract: soft opacity-only fade-in on the incoming snapshot, no old-root fade-out, no transform or large/long animations', () => {
		// Only the incoming snapshot animates; the old snapshot must cut out
		// instead of fading, otherwise the gap reads as a white flash.
		const animations = animationDeclarations(combinedCss).filter(
			(value) => value.toLowerCase() !== 'none'
		);
		expect(animations.length).toBeGreaterThanOrEqual(1);

		for (const declaration of animations) {
			const durations = durationsMs(declaration);
			expect(durations.length, `animation should declare a duration: ${declaration}`).toBeGreaterThan(0);
			for (const duration of durations) {
				expect(duration).toBeGreaterThanOrEqual(150);
				expect(duration).toBeLessThanOrEqual(300);
			}
		}

		// The old-root rule may only appear in the reduced-motion guard as `animation: none`.
		const oldRootBlocks = Array.from(
			combinedCss.matchAll(/::view-transition-old\(root\)\)\s*\{([^}]*)\}/g),
			(match) => match[1]
		);
		expect(combinedCss).not.toContain('page-fade-out');
		for (const block of oldRootBlocks) {
			for (const declaration of animationDeclarations(block)) {
				expect(declaration.toLowerCase()).toBe('none');
			}
		}

		// The new-root rule carries the real fade-in.
		const newRootBlocks = Array.from(
			combinedCss.matchAll(/::view-transition-new\(root\)\)\s*\{([^}]*)\}/g),
			(match) => match[1]
		);
		const newRootAnimations = newRootBlocks
			.flatMap((block) => animationDeclarations(block))
			.filter((declaration) => declaration.toLowerCase() !== 'none');
		expect(newRootAnimations.length).toBeGreaterThanOrEqual(1);

		// Fade: opacity animated in keyframes.
		expect(combinedCss).toMatch(/opacity\s*:\s*0\s*;/);
		expect(combinedCss).toMatch(/opacity\s*:\s*1\s*;/);

		// No rise or other transforms anywhere.
		expect(combinedCss).not.toMatch(/\btransform\s*:/i);
		expect(combinedCss).not.toMatch(/translate/i);
		expect(combinedCss).not.toMatch(/\b(scale|rotate|skew)\s*\(/i);

		// Nothing runs long.
		for (const declaration of animationDeclarations(combinedCss)) {
			for (const duration of durationsMs(declaration)) {
				expect(duration).toBeLessThanOrEqual(400);
			}
		}
	});

	it('keeps the layout safe and dependency-free: no {@html}, inline handlers, admin- classes or new deps', () => {
		expect(layoutSource).not.toContain('{@html');
		expect(layoutSource).not.toMatch(/\s(on[a-z]+)\s*=/i);
		expect(layoutSource).not.toMatch(/\badmin-[\w-]+/);

		// Only the navigation helper is imported; no view-transition library.
		const imports = Array.from(layoutSource.matchAll(/from\s*['"]([^'"]+)['"]/g), (match) => match[1]);
		expect(imports).toEqual(['$app/navigation']);

		// +layout.js remains a single SSR toggle.
		expect(layoutConfigSource.trim()).toMatch(/^export\s+const\s+ssr\s*=\s*false\s*;$/);

		// No new dependencies were added to the web package.
		const pkg = JSON.parse(packageSource) as {
			dependencies?: Record<string, string>;
			devDependencies?: Record<string, string>;
		};
		expect(Object.keys(pkg.dependencies ?? {})).toHaveLength(0);
		expect(Object.keys(pkg.devDependencies ?? {}).sort()).toEqual(
			[
				'@sveltejs/adapter-static',
				'@sveltejs/kit',
				'@sveltejs/ts-content-mapper',
				'@sveltejs/vite-plugin-svelte',
				'@testing-library/jest-dom',
				'@testing-library/svelte',
				'jsdom',
				'svelte',
				'svelte-check',
				'typescript',
				'vite',
				'vitest'
			].sort()
		);
	});
});
