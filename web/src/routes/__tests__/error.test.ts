import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import pageSource from '../+error.svelte?raw';
import ErrorPage from '../+error.svelte';

// Read stylesheet.css from disk because `?raw` CSS imports resolve empty under Vitest;
// runtime-computed module names avoid needing @types/node in svelte-check.
type FsModule = { readFileSync(path: string, encoding: 'utf8'): string };
type Hash = { update(data: string, encoding?: string): { digest(encoding: 'hex'): string } };
type CryptoModule = { createHash(algorithm: string): Hash };
const fsModuleName = ['node', 'fs'].join(':');
const cryptoModuleName = ['node', 'crypto'].join(':');
const { readFileSync: readUtf8File } = (await import(
	/* @vite-ignore */ fsModuleName
)) as FsModule;
const { createHash } = (await import(/* @vite-ignore */ cryptoModuleName)) as CryptoModule;
// Captured so Vite's asset transform doesn't rewrite the URL to a public origin.
const moduleUrl = import.meta.url;
const stylesheetPath = new URL('../../../static/css/stylesheet.css', moduleUrl);
const stylesheetSource = readUtf8File(decodeURIComponent(stylesheetPath.pathname), 'utf8');
const appHtmlPath = new URL('../../app.html', moduleUrl);
const appHtmlSource = readUtf8File(decodeURIComponent(appHtmlPath.pathname), 'utf8');
const stylesheetSha256 = createHash('sha256')
	.update(stylesheetSource, 'utf8')
	.digest('hex');

// `$app/state`'s real `page` is a Svelte 5 reactive proxy, so that reading
// `page.status` / `page.error` inside a `$derived` or template tracks changes.
// Mirror that here with Svelte's own `proxy()` helper and expose it through a
// hoisted holder so individual tests can reassign status and error reactively.
const appState = vi.hoisted(() => ({
	page: null as { status: number; error: { message: string } | null } | null
}));

vi.mock('$app/state', async () => {
	const { proxy } = await import('svelte/internal/client');
	const page = proxy({
		status: 404,
		error: { message: 'Not Found' } as { message: string } | null
	});
	appState.page = page;
	return { page };
});

function norm(text: string | null | undefined): string {
	return (text ?? '').replace(/\s+/g, ' ').trim();
}

// First matching `selector { ... }` block in a source string.
function cssRule(source: string, selector: string): string {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
	expect(match, `missing CSS rule for ${selector}`).not.toBeNull();
	return match![1];
}

function cssRulesMatching(source: string, selectorPattern: RegExp): string[] {
	const blocks: string[] = [];
	const ruleRe = /([^{}]+)\{([^}]*)\}/g;
	let match: RegExpExecArray | null;
	while ((match = ruleRe.exec(source)) !== null) {
		if (selectorPattern.test(match[1])) blocks.push(match[2]);
	}
	return blocks;
}

afterEach(() => {
	cleanup();
	appState.page!.status = 404;
	appState.page!.error = { message: 'Not Found' };
	document.head.querySelectorAll('meta[name="description"]').forEach((el) => el.remove());
	document.title = '';
});

const ART_LABEL =
	'Tiny Font Awesome cat silhouette sitting inside a bright crescent moon with white eye dots, green nose, whiskers, three stars and a small rocket';
const CRESCENT_PATH =
	'M173.87 60.99 A100 100 0 1 0 247.55 208.30 A84 84 0 1 1 173.87 60.99 Z';
const NOSE_PATH = 'M223.2 165.8 L226.1 165.8 L224.6 168 Z';
const STAR_PATH = 'M252 58 L257 73 L272 78 L257 83 L252 98 L247 83 L232 78 L247 73 Z';

describe('error page', () => {
	it('404 branch: renders chrome, copy, dynamic code, links and head metadata', async () => {
		const { container } = render(ErrorPage);

		expect(container.querySelector('nav')).not.toBeNull();
		expect(container.querySelector('footer')).not.toBeNull();
		expect(container.querySelectorAll('h1')).toHaveLength(1);
		expect(container.querySelectorAll('h2')).toHaveLength(0);
		expect(
			screen.getByRole('heading', { level: 1, name: 'Page not found' })
		).toBeTruthy();
		expect(screen.queryByRole('heading', { name: 'Looks like you are lost' })).toBeNull();
		expect(norm(container.querySelector('.hero-line')?.textContent)).toBe(
			'The page you were looking for is lost somewhere in space.'
		);
		expect(container.textContent).not.toContain(
			'The page you were looking for is not around here.'
		);
		expect(container.textContent).not.toContain(
			'This address does not match any page on the site'
		);
		expect(norm(container.querySelector('.error-code')?.textContent)).toBe(
			'Error HTTP 404, Not Found.'
		);

		const links = Array.from(
			container.querySelectorAll<HTMLAnchorElement>('.error-links a')
		);
		expect(links).toHaveLength(2);
		expect(links[0].getAttribute('href')).toBe('/');
		expect(norm(links[0].textContent)).toBe('Back to the home page');
		expect(links[1].getAttribute('href')).toBe('/projects');
		expect(norm(links[1].textContent)).toBe('browse the projects');

		expect(container.textContent).not.toContain('Something broke');
		expect(container.textContent).not.toContain('Something went wrong');
		expect(screen.queryByRole('img')).not.toBeNull();

		await waitFor(() => {
			expect(document.title).toBe('404 | Wokis');
		});
		const meta = document.head.querySelector('meta[name="description"]');
		expect(meta).not.toBeNull();
		expect(meta?.getAttribute('content')).toBe('Error page for Wokis.');
	});

	it('500 branch: switches reactively to server-error copy and removes the art', async () => {
		const { container } = render(ErrorPage);
		await screen.findByRole('heading', { level: 1, name: 'Page not found' });

		appState.page!.status = 500;
		appState.page!.error = { message: 'Internal Error' };

		await screen.findByRole('heading', { level: 1, name: 'Something went wrong' });
		expect(screen.queryByRole('heading', { name: 'Page not found' })).toBeNull();
		expect(container.querySelectorAll('h1')).toHaveLength(1);
		expect(container.querySelectorAll('h2')).toHaveLength(0);
		expect(screen.queryByRole('heading', { name: 'Something broke' })).toBeNull();
		expect(norm(container.querySelector('.hero-line')?.textContent)).toBe(
			'Something broke on my side.'
		);
		expect(container.textContent).not.toContain(
			'The page stopped before it could finish loading'
		);
		expect(container.textContent).not.toContain('lost somewhere in space');
		expect(container.textContent).not.toContain('This address does not match');
		expect(norm(container.querySelector('.error-code')?.textContent)).toBe(
			'Error HTTP 500, Internal Error.'
		);
		expect(screen.queryByRole('img')).toBeNull();
		expect(container.querySelector('.error-art')).toBeNull();

		await waitFor(() => {
			expect(document.title).toBe('500 | Wokis');
		});
	});

	it('falls back to "Unknown error" when page.error is null', async () => {
		appState.page!.status = 404;
		appState.page!.error = null;

		const { container } = render(ErrorPage);

		expect(
			screen.getByRole('heading', { level: 1, name: 'Page not found' })
		).toBeTruthy();
		expect(norm(container.querySelector('.error-code')?.textContent)).toBe(
			'Error HTTP 404, Unknown error.'
		);
	});

	it('renders the approved FA6 cat art at scale 0.18 verbatim with all required invariants', async () => {
		const { container } = render(ErrorPage);

		const art = container.querySelector('.error-art');
		expect(art).not.toBeNull();
		const svg = art!.querySelector<SVGSVGElement>('svg');
		expect(svg).not.toBeNull();

		expect(svg!.getAttribute('role')).toBe('img');
		expect(svg!.getAttribute('aria-label')).toBe(ART_LABEL);
		expect(svg!.getAttribute('viewBox')).toBe('0 0 320 320');
		expect(svg!.getAttribute('width')).toBe('380');
		expect(svg!.getAttribute('height')).toBe('380');
		expect(screen.getByRole('img', { name: ART_LABEL })).toBeTruthy();

		// Golden-art freeze: the approved SVG has exactly 19 path/circle/g elements.
		expect(svg!.querySelectorAll('path, circle, g')).toHaveLength(19);

		const paths = Array.from(svg!.querySelectorAll('path'));
		const pathDs = paths.map((path) => path.getAttribute('d'));

		expect(pathDs).toContain(CRESCENT_PATH);
		const crescent = paths.find((path) => path.getAttribute('d') === CRESCENT_PATH);
		expect(crescent?.getAttribute('fill')).toBe('#01b05b');

		expect(pathDs).toContain(NOSE_PATH);
		expect(pathDs).toContain(STAR_PATH);
		const nose = paths.find((path) => path.getAttribute('d') === NOSE_PATH);
		expect(nose?.getAttribute('fill')).toBe('#01b05b');

		// First group is the rocket; second is the Font Awesome Free 6.7.2 solid cat at scale 0.18.
		const groups = Array.from(svg!.querySelectorAll('g'));
		expect(groups).toHaveLength(2);
		const rocket = groups[0];
		expect(rocket?.getAttribute('transform')).toBe(
			'translate(278 140) rotate(45) scale(0.85)'
		);
		const catGroup = groups[1];
		expect(catGroup?.getAttribute('transform')).toBe('translate(144 138) scale(0.18)');
		expect(catGroup?.getAttribute('fill')).toBe('#1b1f24');
		const catPathD = catGroup?.querySelector('path')?.getAttribute('d') ?? '';
		expect(catPathD).toHaveLength(851);
		expect(createHash('sha256').update(catPathD).digest('hex')).toBe(
			'cb103b646d75f151689450ee79fa4873ebb130b8b39f819f94ca3376dd20f736'
		);

		const circles = Array.from(svg!.querySelectorAll('circle'));
		const findCircle = (cx: string, cy: string, r: string) =>
			circles.find(
				(c) =>
					c.getAttribute('cx') === cx &&
					c.getAttribute('cy') === cy &&
					c.getAttribute('r') === r
			);
		expect(findCircle('84', '66', '5')?.getAttribute('fill')).toBe('#01b05b');
		expect(findCircle('272', '236', '4')?.getAttribute('fill')).toBe('#1b1f24');
		expect(findCircle('0', '-2', '5.5')?.getAttribute('fill')).toBe('#fdfdfd');

		// Two white eye dots (r=2.9) aligned to the FA6 eye cut-outs, distinct from the rocket window.
		const eyeDots = Array.from(svg!.querySelectorAll('circle[r="2.9"]'));
		expect(eyeDots).toHaveLength(2);
		expect(eyeDots.map((dot) => dot.getAttribute('cx')).sort()).toEqual(['218.9', '230.4']);
		for (const dot of eyeDots) {
			expect(dot.getAttribute('cy')).toBe('161');
			expect(dot.getAttribute('fill')).toBe('#fdfdfd');
		}

		// Four ink whiskers from the FA6 cheeks (no paper whiskers over the cat head).
		const whiskers = paths.filter((path) => path.getAttribute('stroke-width') === '0.8');
		expect(whiskers).toHaveLength(4);
		for (const whisker of whiskers) {
			expect(whisker.getAttribute('stroke')).toBe('#1b1f24');
			expect(whisker.getAttribute('fill')).toBe('none');
			expect(whisker.getAttribute('stroke-linecap')).toBe('round');
		}

		// Three stars: one sparkle path and two star dots.
		expect(pathDs).toContain(STAR_PATH);
		expect(findCircle('84', '66', '5')).toBeDefined();
		expect(findCircle('272', '236', '4')).toBeDefined();

		// No remnants of the rejected designs.
		expect(svg!.querySelector('ellipse')).toBeNull();
		expect(pageSource).not.toMatch(/<ellipse|foreleg|helmet|\bpaw\b/i);
	});

	it('displays the art smaller than its literal attributes via scoped CSS', () => {
		const artRules = cssRulesMatching(pageSource, /\.error-art\s+svg/);
		expect(artRules.length).toBeGreaterThanOrEqual(2);

		expect(artRules[0]).toMatch(/width:\s*320px/);
		expect(artRules[0]).toMatch(/height:\s*auto/);
		expect(artRules[0]).toMatch(/max-width:\s*100%/);
		expect(artRules[0]).not.toMatch(/font-size|12em/);

		const smallRule = artRules.find((body) => /width:\s*240px/.test(body));
		expect(smallRule, 'missing 240px mobile override').toBeDefined();
		expect(pageSource).toMatch(
			/@media only screen and \(max-width: 885px\) \{[\s\S]*?\.error-art svg\s*\{\s*width:\s*240px;\s*\}/
		);

		// The literal SVG attributes are pinned; CSS does the visual scaling.
		expect(pageSource).toContain('width="380" height="380"');
		expect(pageSource).not.toMatch(/12em|icon-font/);
	});

	it('wraps nav, main and footer inside a single .error-page element in order', async () => {
		const { container } = render(ErrorPage);
		await screen.findByRole('heading', { level: 1, name: 'Page not found' });

		const errorPages = container.querySelectorAll('.error-page');
		expect(errorPages).toHaveLength(1);
		const errorPage = errorPages[0];
		expect(container.firstElementChild).toBe(errorPage);

		// Nav before main before footer, all direct children of the height wrapper.
		const nav = errorPage.querySelector(':scope > nav');
		const main = errorPage.querySelector(':scope > main');
		const footer = errorPage.querySelector(':scope > footer');
		expect(nav).not.toBeNull();
		expect(main).not.toBeNull();
		expect(footer).not.toBeNull();
		// Nav's own menu overlay may add siblings, so compare only the structural children.
		const structural = Array.from(errorPage.children).filter((el) =>
			['NAV', 'MAIN', 'FOOTER'].includes(el.tagName)
		);
		expect(structural).toEqual([nav, main, footer]);
	});

	it('source contract: full-height centered layout replaces the 72vh floor', () => {
		const pageRule = cssRule(pageSource, '.error-page');
		expect(pageRule).toMatch(/min-height:\s*100vh/);
		expect(pageRule).toMatch(/display:\s*flex/);
		expect(pageRule).toMatch(/flex-(?:flow|direction):\s*column/);

		const mainRule = cssRule(pageSource, 'main');
		expect(mainRule).toMatch(/flex:\s*1\b/);
		expect(mainRule).toMatch(/justify-content:\s*center/);
		expect(mainRule).not.toMatch(/min-height/);

		const containerRule = cssRule(pageSource, '.error-container');
		expect(containerRule).toMatch(/justify-content:\s*center/);
		expect(containerRule).not.toMatch(/justify-content:\s*space-between/);

		// No leftover viewport magic-floor values (72vh/65vh or anything other than the full-height floor).
		expect(pageSource).not.toContain('72vh');
		expect(pageSource).not.toContain('65vh');
		const vhValues = pageSource.match(/\d+(?:\.\d+)?vh\b/g) ?? [];
		expect(vhValues).toContain('100vh');
		expect(vhValues.every((value) => value === '100vh')).toBe(true);
	});

	it('omits the waves and keeps nav before main and footer after main', async () => {
		const { container } = render(ErrorPage);
		await screen.findByRole('heading', { level: 1, name: 'Page not found' });

		const errorPage = container.querySelector('.error-page');
		expect(errorPage).not.toBeNull();
		const main = errorPage!.querySelector('main');
		expect(main).not.toBeNull();
		expect(main!.querySelectorAll('svg.wave')).toHaveLength(0);
		expect(container.querySelectorAll('svg.wave')).toHaveLength(0);

		// The wave components were dropped with the duplicated text on this page.
		expect(pageSource).not.toContain('<Wave');
		expect(pageSource).not.toContain('variant="green"');
		expect(pageSource).not.toContain('variant="dark"');

		const nav = errorPage!.querySelector('nav');
		const footer = errorPage!.querySelector('footer');
		expect(nav).not.toBeNull();
		expect(footer).not.toBeNull();
		expect(
			Boolean(nav!.compareDocumentPosition(main!) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(main!.compareDocumentPosition(footer!) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
	});

	it('source contract: banned patterns are absent from the error page', () => {
		const banned = [
			'startViewTransition',
			'page-fade',
			'onNavigate',
			'@keyframes',
			'animation',
			'transition',
			'·',
			'—',
			'–',
			'twitter',
			'box-shadow',
			'style=',
			// Rejected Font Awesome Pro astronaut path data (the approved cat is FA6 Free, not Pro).
			'M290.59 192c',
			'fa-cat-space',
			'e001',
			// Rejected foreleg/paw shapes: the approved FA6 cat art has no separate paws or rounded paw pads.
			'M180 211.5',
			'rx="5"'
		];

		for (const token of banned) {
			expect(pageSource, `banned token in +error.svelte: ${token}`).not.toContain(token);
		}
		expect(pageSource).not.toMatch(/\{\s*@html\s/);

		// The hidden found page route stays unlinked from the error page.
		expect(pageSource).not.toContain('this-page-does-not-exist-xyz');

		// The approved FA6 Free solid cat path and its CC BY 4.0 attribution must survive in source.
		expect(pageSource).toContain('M320 192l17.1');
		expect(pageSource).toContain('Font Awesome Free 6.7.2');
		expect(pageSource).toContain('<!--! Font Awesome Free 6.7.2');

		// The SVG uses only wokis palette colors.
		const artSource = pageSource.match(/<svg width="380"[\s\S]*?<\/svg>/)?.[0] ?? '';
		expect(artSource).not.toBe('');
		const artColors = Array.from(new Set(artSource.match(/#[0-9a-f]{6}/gi) ?? []));
		expect(artColors.sort()).toEqual(['#01b05b', '#1b1f24', '#fdfdfd']);

		// V9 tokens copied into the scoped error styles.
		expect(pageSource).toMatch(/--error-text:\s*#1b1f24/i);
		const containerRule = cssRule(pageSource, '.error-container');
		expect(containerRule).toMatch(/--error-text:\s*#1b1f24/i);
		const headingRule = cssRule(pageSource, '.error-heading');
		expect(headingRule).not.toMatch(/border-bottom/);
		expect(headingRule).toMatch(/color:\s*var\(--nav_background\)/);
		expect(pageSource).not.toContain('border-bottom');
		expect(pageSource).not.toContain('var(--card_border)');
		const copyRule = cssRule(pageSource, '.error-copy p');
		expect(copyRule).toMatch(/font-size:\s*1\.15em/);
		expect(copyRule).toMatch(/line-height:\s*1\.7/);

		// Shared stylesheet is untouched by the 404 wave.
		expect(stylesheetSha256).toBe(
			'ae27b388059bec3a5a087419416bafcebed2d17edd3e1cc09d5302eddcce2d92'
		);
		expect(stylesheetSource).toMatch(/--nav_background:\s*#006936/i);
		expect(stylesheetSource).toMatch(/--card_border:\s*#/i);
	});

});

describe('app.html icon credit', () => {
	it('source contract: ships the Font Awesome Free 6.7.2 CC BY credit once, decoupled from the 5.13.0 CDN script', () => {
		const credit =
			'<!--! Font Awesome Free 6.7.2 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc. -->';

		// Exact shipped credit comment appears once (never silently deleted or duplicated).
		expect(appHtmlSource.split(credit)).toHaveLength(2);
		expect((appHtmlSource.match(/<!--! Font Awesome Free 6\.7\.2/g) ?? []).length).toBe(1);
		expect(appHtmlSource).toContain('CC BY 4.0');
		expect(appHtmlSource).toContain('SIL OFL 1.1');
		expect(appHtmlSource).toContain('MIT License');

		// Clarifying comment keeps the 6.7.2 inline-art credit distinct from the older CDN bundle.
		const clarifier = appHtmlSource.match(/<!--\s*Inline icon credit:[^\n]*-->/)?.[0];
		expect(clarifier, 'missing Inline icon credit clarifier').toBeDefined();
		expect(clarifier).toContain('6.7.2');
		expect(clarifier).toContain('Font Awesome 5.13.0');
		expect(clarifier).toContain('+error.svelte');

		const scriptTag =
			'<script defer src="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.13.0/js/all.min.js"></script>';
		const creditIndex = appHtmlSource.indexOf(credit);
		const scriptIndex = appHtmlSource.indexOf(scriptTag);
		expect(creditIndex).toBeGreaterThanOrEqual(0);
		expect(scriptIndex).toBeGreaterThan(creditIndex);

		// The 6.7.2 credit never sits immediately above the 5.13.0 script tag.
		const between = appHtmlSource.slice(creditIndex + credit.length, scriptIndex);
		expect(between).toMatch(/\n[ \t]*\n/);
	});

	it('ships the Font Awesome Free 5.13.0 inline-icon credit once, before the clarifier, with all licenses', () => {
		const credit513 = appHtmlSource.match(/<!--! Font Awesome Free 5\.13\.0[^\n]*?-->/)?.[0];
		expect(credit513, 'missing Font Awesome Free 5.13.0 inline-icon credit').toBeDefined();
		expect((appHtmlSource.match(/<!--! Font Awesome Free 5\.13\.0/g) ?? []).length).toBe(1);
		expect(credit513).toContain('CC BY 4.0');
		expect(credit513).toContain('SIL OFL 1.1');
		expect(credit513).toContain('MIT License');
		expect(credit513?.startsWith('<!--!')).toBe(true);
		expect(credit513?.endsWith('-->')).toBe(true);

		const credit672 = appHtmlSource.match(/<!--! Font Awesome Free 6\.7\.2[^\n]*?-->/)?.[0];
		expect(credit672, 'missing Font Awesome Free 6.7.2 credit').toBeDefined();
		expect((appHtmlSource.match(/<!--! Font Awesome Free 6\.7\.2/g) ?? []).length).toBe(1);

		const clarifier = appHtmlSource.match(/<!--\s*Inline icon credit:[^\n]*-->/)?.[0];
		expect(clarifier, 'missing Inline icon credit clarifier').toBeDefined();
		expect(clarifier).toContain('6.7.2');
		expect(clarifier).toContain('Font Awesome 5.13.0');
		expect(clarifier).toContain('+error.svelte');

		const credit513Index = appHtmlSource.indexOf(credit513 ?? '');
		const clarifierIndex = appHtmlSource.indexOf(clarifier ?? '');
		const credit672Index = appHtmlSource.indexOf(credit672 ?? '');
		expect(credit513Index).toBeGreaterThanOrEqual(0);
		expect(clarifierIndex).toBeGreaterThan(credit513Index);
		expect(credit672Index).toBeGreaterThan(clarifierIndex);

		const scriptTag =
			'<script defer src="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.13.0/js/all.min.js"></script>';
		const scriptIndex = appHtmlSource.indexOf(scriptTag);
		expect(scriptIndex).toBeGreaterThan(credit672Index);
		const between = appHtmlSource.slice(
			credit672Index + (credit672?.length ?? 0),
			scriptIndex
		);
		expect(between).toMatch(/\n[ \t]*\n/);
	});
});
