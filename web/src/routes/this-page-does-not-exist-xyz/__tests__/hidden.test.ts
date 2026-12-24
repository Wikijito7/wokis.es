import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import pageSource from '../+page.svelte?raw';
import HiddenPage from '../+page.svelte';

// Read route files from disk because `?raw` cannot list a directory; the module
// specifiers are computed so svelte-check needs no @types/node while Node's fs is
// used at test runtime only.
type FsModule = {
	readFileSync(path: string, encoding: 'utf8'): string;
	readdirSync(path: string): string[];
	statSync(path: string): { isDirectory(): boolean };
};
const fsModuleName = ['node', 'fs'].join(':');
const { readFileSync: readUtf8File, readdirSync, statSync } = (await import(
	/* @vite-ignore */ fsModuleName
)) as FsModule;
// Capture import.meta.url in a variable so Vite doesn't rewrite the file URL via its
// asset import.meta.url transform into a public-origin URL.
const moduleUrl = import.meta.url;
const routeDirPath = decodeURIComponent(new URL('../', moduleUrl).pathname);
const srcDirPath = decodeURIComponent(new URL('../../../', moduleUrl).pathname);

function joinPath(dir: string, entry: string): string {
	return `${dir.replace(/\/$/, '')}/${entry}`;
}

function collectSourceFiles(dir: string): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir)) {
		if (entry === '__tests__') continue;
		const full = joinPath(dir, entry);
		if (statSync(full).isDirectory()) {
			files.push(...collectSourceFiles(full));
		} else if (!/\.(?:test|spec)\.[jt]s$/.test(entry)) {
			files.push(full);
		}
	}
	return files;
}

function norm(text: string | null | undefined): string {
	return (text ?? '').replace(/\s+/g, ' ').trim();
}

afterEach(() => {
	cleanup();
	document.head.querySelectorAll('meta[name="description"]').forEach((el) => el.remove());
	document.title = '';
});

describe('hidden found page', () => {
	it('renders a fresh <svelte:head> title and meta description', async () => {
		render(HiddenPage);

		await waitFor(() => {
			expect(document.title).toBe('This page does not exist | Wokis');
		});

		const meta = document.head.querySelector('meta[name="description"]');
		expect(meta).not.toBeNull();
		expect(meta?.getAttribute('content')).toBe('A hidden page that says it does not exist.');
	});

	it('renders exactly one h1, the quirky sentence and a home link', async () => {
		const { container } = render(HiddenPage);
		await screen.findByRole('heading', { level: 1, name: 'This page does not exist' });

		const headings = container.querySelectorAll('h1');
		expect(headings).toHaveLength(1);
		expect(norm(headings[0].textContent)).toBe('This page does not exist');
		expect(container.querySelectorAll('h2')).toHaveLength(0);
		expect(screen.queryByRole('heading', { level: 2 })).toBeNull();

		const main = container.querySelector('main');
		expect(main).not.toBeNull();

		const paragraphs = Array.from(main!.querySelectorAll('p'));
		expect(paragraphs).toHaveLength(2);
		expect(norm(paragraphs[0].textContent)).toBe(
			'Except it does. You did it. You found gold.'
		);
		expect(norm(paragraphs[1].textContent)).toBe(
			'You found the page that says otherwise. Good on you!'
		);
		const combinedCopy = norm(paragraphs.map((paragraph) => paragraph.textContent).join(' '));
		expect(combinedCopy).toBe(
			'Except it does. You did it. You found gold. You found the page that says otherwise. Good on you!'
		);
		// Guard only against the retired short sentence; its fragments legitimately
		// appear across the two paragraphs.
		const oldSentence = 'Except it does. You found the page that says otherwise.';
		expect(combinedCopy).not.toContain(oldSentence);
		expect(pageSource).not.toContain(oldSentence);

		const links = Array.from(main!.querySelectorAll<HTMLAnchorElement>('a'));
		expect(links).toHaveLength(1);
		expect(links[0].getAttribute('href')).toBe('/');
		expect(norm(links[0].textContent)).toBe('Back to the home page');

		// The meta joke is a real page, not a fake 404 error readout.
		expect(container.textContent).not.toContain('Error HTTP');
		expect(container.textContent).not.toContain('Page not found');
		expect(pageSource).not.toContain('Error HTTP');
	});

	it('wraps Nav, main and Footer in order inside a single .found-page element', async () => {
		const { container } = render(HiddenPage);
		await screen.findByRole('heading', { level: 1, name: 'This page does not exist' });

		const wrappers = container.querySelectorAll('.found-page');
		expect(wrappers).toHaveLength(1);
		const foundPage = wrappers[0];
		expect(foundPage.querySelector('nav')).not.toBeNull();
		expect(foundPage.querySelector('main')).not.toBeNull();
		expect(foundPage.querySelector('footer')).not.toBeNull();

		const nav = foundPage.querySelector(':scope > nav');
		const main = foundPage.querySelector(':scope > main');
		const footer = foundPage.querySelector(':scope > footer');
		expect(nav).not.toBeNull();
		expect(main).not.toBeNull();
		expect(footer).not.toBeNull();

		// Nav's own menu overlay may add siblings, so compare only the structural children.
		const structural = Array.from(foundPage.children).filter((el) =>
			['NAV', 'MAIN', 'FOOTER'].includes(el.tagName)
		);
		expect(structural).toEqual([nav, main, footer]);

		expect(
			Boolean(nav!.compareDocumentPosition(main!) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(main!.compareDocumentPosition(footer!) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
	});

	it('has no waves, divider lines, cat art, transitions or injected markup', async () => {
		const { container } = render(HiddenPage);
		await screen.findByRole('heading', { level: 1, name: 'This page does not exist' });

		expect(container.querySelectorAll('svg.wave')).toHaveLength(0);
		expect(pageSource).not.toContain('<Wave');
		expect(pageSource).not.toContain('variant="green"');
		expect(pageSource).not.toContain('variant="dark"');

		const banned = [
			'border-bottom',
			'border-top',
			'var(--card_border)',
			'{@html}',
			'transition',
			'style=',
			'·',
			'—',
			'–',
			'twitter',
			'box-shadow',
			'<svg',
			'M320 192l17.1',
			'<!--! Font Awesome Free',
			'role="img"'
		];

		for (const token of banned) {
			expect(pageSource, `banned token in hidden page: ${token}`).not.toContain(token);
		}
		expect(container.querySelector('[role="img"]')).toBeNull();
		expect(container.querySelector('svg')).toBeNull();
	});

	it('wraps only the word gold in one .gold span across two paragraphs without altering the copy', async () => {
		const { container } = render(HiddenPage);
		await screen.findByRole('heading', { level: 1, name: 'This page does not exist' });

		const main = container.querySelector('main');
		expect(main).not.toBeNull();

		const paragraphs = Array.from(main!.querySelectorAll('p'));
		expect(paragraphs).toHaveLength(2);
		expect(main!.querySelectorAll('p')).toHaveLength(2);
		expect(paragraphs[0].querySelectorAll('p')).toHaveLength(0);
		expect(paragraphs[1].querySelectorAll('p')).toHaveLength(0);
		expect(container.querySelectorAll('h2')).toHaveLength(0);

		const firstCopy = 'Except it does. You did it. You found gold.';
		const secondCopy = 'You found the page that says otherwise. Good on you!';
		const expectedCopy = `${firstCopy} ${secondCopy}`;
		expect(norm(paragraphs[0].textContent)).toBe(firstCopy);
		expect(norm(paragraphs[1].textContent)).toBe(secondCopy);
		expect(norm(paragraphs.map((paragraph) => paragraph.textContent).join(' '))).toBe(
			expectedCopy
		);

		// No line-break markup: the split into two paragraphs is the only break.
		expect(Array.from(main!.querySelectorAll('br'))).toHaveLength(0);
		expect(Array.from(container.querySelectorAll('br'))).toHaveLength(0);

		const goldSpans = Array.from(main!.querySelectorAll('span.gold'));
		expect(goldSpans).toHaveLength(1);
		expect(goldSpans[0].textContent).toBe('gold');
		expect(goldSpans[0].parentElement).toBe(paragraphs[0]);
		expect(paragraphs[0].querySelectorAll('span')).toHaveLength(5);
		expect(paragraphs[0].querySelectorAll('span.gold')).toHaveLength(1);
		expect(paragraphs[1].querySelectorAll('span')).toHaveLength(0);
		expect(container.querySelectorAll('span.gold')).toHaveLength(1);

		// Per-letter wiggle: .gold holds exactly four contiguous child spans
		// (g, o, l, d) with no whitespace text nodes between them.
		const goldLetters = Array.from(goldSpans[0].children);
		expect(goldLetters).toHaveLength(4);
		expect(goldLetters.map((letter) => letter.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN', 'SPAN']);
		expect(goldLetters.map((letter) => letter.textContent)).toEqual(['g', 'o', 'l', 'd']);
		expect(goldLetters.every((letter) => letter.children.length === 0)).toBe(true);
		expect(Array.from(goldSpans[0].childNodes)).toEqual(goldLetters);
		expect(
			Array.from(goldSpans[0].childNodes).filter((node) => node.nodeType === Node.TEXT_NODE)
		).toHaveLength(0);
		expect(goldLetters.map((letter) => letter.textContent).join('')).toBe('gold');

		// Ordering: the first paragraph precedes the second, which contains no gold.
		expect(
			Boolean(
				paragraphs[0].compareDocumentPosition(paragraphs[1]) &
					Node.DOCUMENT_POSITION_FOLLOWING
			)
		).toBe(true);
		expect(
			Boolean(
				goldSpans[0].compareDocumentPosition(paragraphs[1]) &
					Node.DOCUMENT_POSITION_FOLLOWING
			)
		).toBe(true);

		// Source copy: strip only the inline span tags, then both halves must
		// still be present verbatim and the split must be two sibling paragraphs.
		const sourceWithoutSpans = pageSource.replace(/<\/?span[^>]*>/g, '');
		expect(sourceWithoutSpans).toContain(firstCopy);
		expect(sourceWithoutSpans).toContain(secondCopy);
		expect(pageSource).not.toMatch(/<br\s*\/?>/i);
		expect(sourceWithoutSpans).not.toContain(
			'Except it does. You found the page that says otherwise.'
		);

		const mainStart = pageSource.indexOf('<main>');
		const mainEnd = pageSource.indexOf('</main>');
		expect(mainStart).toBeGreaterThanOrEqual(0);
		expect(mainEnd).toBeGreaterThan(mainStart);
		const mainSource = pageSource.slice(mainStart + '<main>'.length, mainEnd);
		const mainParagraphs = mainSource.match(/<p>[\s\S]*?<\/p>/g) ?? [];
		expect(mainParagraphs).toHaveLength(2);
		expect(mainParagraphs[0]!).toBe(
			`<p>Except it does. You did it. You found <span class="gold"><span>g</span><span>o</span><span>l</span><span>d</span></span>.</p>`
		);
		expect(mainParagraphs[1]!).toBe(
			'<p>You found the page that says otherwise. Good on you!</p>'
		);
		expect(mainSource).not.toMatch(/<br\s*\/?>/i);
		expect(mainSource).not.toMatch(/<h2[\s>]/i);
	});

	it('styles gold with a per-letter staggered bounce and a reduced-motion fallback', () => {
		expect(pageSource).toContain('.gold');

		// The word wrapper keeps only colour/weight: no whole-word transform,
		// animation, rotation or letter-spacing of its own.
		const goldBlock = pageSource.match(/\.gold\s*\{([^}]*)\}/)?.[1] ?? '';
		expect(goldBlock).not.toBe('');
		expect(goldBlock).toMatch(/color:\s*#b8860b/);
		expect(goldBlock).toMatch(/font-weight:\s*700/);
		expect(goldBlock).not.toMatch(/transform\s*:/);
		expect(goldBlock).not.toMatch(/animation\s*:/);
		expect(goldBlock).not.toMatch(/rotate\(/);
		expect(goldBlock).not.toMatch(/letter-spacing/);

		// Each letter span is inline-block and runs the staggered bounce.
		const letterBlock = pageSource.match(/\.gold\s*>\s*span\s*\{([^}]*)\}/)?.[1] ?? '';
		expect(letterBlock).not.toBe('');
		expect(letterBlock).toMatch(/display:\s*inline-block/);
		expect(letterBlock).toMatch(
			/animation:\s*letter-bounce\s+1\.2s\s+ease-in-out\s+infinite/
		);

		// Exactly four per-letter delay rules with the exact staggered values.
		const delayRules = Array.from(
			pageSource.matchAll(
				/\.gold\s*>\s*span:nth-child\((\d+)\)\s*\{\s*animation-delay:\s*([^;]+);\s*\}/g
			)
		).map((match) => [match[1], match[2].replace(/\s+/g, ' ').trim()]);
		expect(delayRules).toEqual([
			['1', '0s'],
			['2', '0.15s'],
			['3', '0.3s'],
			['4', '0.45s']
		]);
		expect(pageSource.match(/nth-child\(/g) ?? []).toHaveLength(4);

		// Exactly one keyframes block named letter-bounce with two stops.
		const keyframeHeaders = pageSource.match(/@keyframes\s+[a-z0-9-]+/gi) ?? [];
		expect(keyframeHeaders).toHaveLength(1);
		expect(keyframeHeaders[0]).toMatch(/@keyframes\s+letter-bounce$/i);

		const keyframeStops = (pageSource.match(/\d+%(?:\s*,\s*\d+%)?\s*\{/g) ?? []).map(
			(stop) => stop.replace(/\s+/g, ' ').trim()
		);
		expect(keyframeStops).toEqual(['0%, 100% {', '50% {']);

		expect(pageSource).toMatch(
			/@keyframes\s+letter-bounce\s*\{[\s\S]*?0%,\s*100%\s*\{[^}]*transform:\s*translateY\(0\)\s*;/
		);
		expect(pageSource).toMatch(
			/@keyframes\s+letter-bounce\s*\{[\s\S]*?50%\s*\{[^}]*transform:\s*translateY\(-3px\)\s*;/
		);

		// The old whole-word animation and its properties must be gone.
		expect(pageSource).not.toContain('gold-wiggle');
		expect(pageSource).not.toContain('rotate(');
		expect(pageSource).not.toContain('translateX(');
		expect(pageSource).not.toContain('letter-spacing');
		expect(pageSource).not.toContain('translateY(-2px)');
		expect(pageSource).not.toContain('translateY(-4px)');

		// Exactly two animation declarations: the bounce and reduced-motion none.
		const animationDeclarations = pageSource.match(/animation\s*:/g) ?? [];
		expect(animationDeclarations).toHaveLength(2);
		expect(pageSource).toMatch(
			/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\.gold\s*>\s*span\s*\{[^}]*animation:\s*none\s*;?/
		);

		// Exactly two transform declarations, small amplitude only.
		const transformDeclarations = pageSource.match(/transform\s*:/g) ?? [];
		expect(transformDeclarations).toHaveLength(2);
		const normalizeValue = (value: string) => value.replace(/\s+/g, ' ').trim();
		expect((pageSource.match(/translateY\([^)]*\)/g) ?? []).map(normalizeValue)).toEqual([
			'translateY(0)',
			'translateY(-3px)'
		]);
		expect(pageSource).not.toMatch(/skew\(|scale\(|matrix\(/i);
		expect(pageSource).not.toMatch(/gradient/i);
		expect(pageSource).not.toContain('box-shadow');
		expect(pageSource).not.toMatch(/text-shadow|filter\s*:|glow/i);

		// Page-level transitions remain banned; this is only a micro-animation.
		expect(pageSource).not.toContain('transition');
		expect(pageSource).not.toContain('startViewTransition');
		expect(pageSource).not.toContain('page-fade');
		expect(pageSource).not.toContain('onNavigate');
	});

	it('source contract: full-height centered layout uses the wokis nav token', () => {
		expect(pageSource).toMatch(/min-height:\s*100vh/);
		expect(pageSource).toMatch(/flex:\s*1\b/);
		expect(pageSource).toMatch(/justify-content:\s*center/);
		expect(pageSource).toMatch(/var\(--nav_background\)/);
		expect(pageSource).toContain('.found-page');
	});

	it('route contract: no +page.js or 404 throw, and the route stays unlinked elsewhere', () => {
		const routeEntries = readdirSync(routeDirPath);
		expect(routeEntries).not.toContain('+page.js');
		expect(routeEntries).toContain('+page.svelte');

		expect(pageSource).not.toMatch(/error\(\s*404/);
		expect(pageSource).not.toMatch(/status:\s*404/);
		expect(pageSource).not.toContain('+error.svelte');

		const routeName = 'this-page-does-not-exist-xyz';
		const referencingFiles = collectSourceFiles(srcDirPath)
			.filter((file) => !file.startsWith(routeDirPath))
			.filter((file) => readUtf8File(file, 'utf8').includes(routeName));
		expect(referencingFiles).toEqual([]);
	});
});
