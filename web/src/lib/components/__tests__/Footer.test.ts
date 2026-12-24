import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import Footer from '../Footer.svelte';
import footerSource from '../Footer.svelte?raw';

// Canonical Font Awesome Free 5.13.0 path data (solid/code and solid/heart).
const CODE_PATH =
	'M278.9 511.5l-61-17.7c-6.4-1.8-10-8.5-8.2-14.9L346.2 8.7c1.8-6.4 8.5-10 14.9-8.2l61 17.7c6.4 1.8 10 8.5 8.2 14.9L293.8 503.3c-1.9 6.4-8.5 10.1-14.9 8.2zm-114-112.2l43.5-46.4c4.6-4.9 4.3-12.7-.8-17.2L117 256l90.6-79.7c5.1-4.5 5.5-12.3.8-17.2l-43.5-46.4c-4.5-4.8-12.1-5.1-17-.5L3.8 247.2c-5.1 4.7-5.1 12.8 0 17.5l144.1 135.1c4.9 4.6 12.5 4.4 17-.5zm327.2.6l144.1-135.1c5.1-4.7 5.1-12.8 0-17.5L492.1 112.1c-4.8-4.5-12.4-4.3-17 .5L431.6 159c-4.6 4.9-4.3 12.7.8 17.2L523 256l-90.6 79.7c-5.1 4.5-5.5 12.3-.8 17.2l43.5 46.4c4.5 4.9 12.1 5.1 17 .6z';
const HEART_PATH =
	'M462.3 62.6C407.5 15.9 326 24.3 275.7 76.2L256 96.5l-19.7-20.3C186.1 24.3 104.5 15.9 49.7 62.6c-62.8 53.6-66.1 149.8-9.9 207.9l193.5 199.8c12.5 12.9 32.8 12.9 45.3 0l193.5-199.8c56.3-58.1 53-154.3-9.8-207.9z';

function expectInlineIcon(svg: Element | null, iconClass: string, pathData: string) {
	expect(svg, `missing svg.${iconClass}`).not.toBeNull();
	const el = svg as SVGElement;
	expect(el.tagName.toLowerCase()).toBe('svg');
	expect(el.classList.contains(iconClass)).toBe(true);
	expect(el.getAttribute('fill')).toBe('currentColor');
	expect(el.getAttribute('aria-hidden')).toBe('true');
	expect(el.getAttribute('role')).toBeNull();
	const path = el.querySelector('path');
	expect(path, `missing <path> in svg.${iconClass}`).not.toBeNull();
	expect(path?.getAttribute('d')).toBe(pathData);
}

function norm(text: string | null | undefined): string {
	return (text ?? '').replace(/\s+/g, ' ').trim();
}

function getColumns(container: HTMLElement): HTMLElement[] {
	const content = container.querySelector<HTMLElement>('footer #footercontent');
	expect(content).not.toBeNull();
	return Array.from(content?.children ?? []).filter(
		(child): child is HTMLElement => child.tagName === 'DIV'
	);
}

function findDeepestWithText(root: HTMLElement, text: string): HTMLElement | null {
	const matches = Array.from(root.querySelectorAll<HTMLElement>('*')).filter((el) =>
		norm(el.textContent).includes(text)
	);
	return (
		matches.find((el) => !matches.some((other) => other !== el && el.contains(other))) ?? null
	);
}

function findTextContainer(root: HTMLElement, text: string): HTMLElement | null {
	const paragraphs = Array.from(root.querySelectorAll<HTMLElement>('p')).filter((el) =>
		norm(el.textContent).includes(text)
	);
	return paragraphs[0] ?? findDeepestWithText(root, text);
}

function findHeading(root: HTMLElement, text: string): HTMLElement | undefined {
	return Array.from(
		root.querySelectorAll<HTMLElement>('p, h1, h2, h3, h4, h5, h6, b, strong')
	).find((el) => norm(el.textContent) === text);
}

afterEach(() => {
	cleanup();
});

describe('Footer', () => {
	it('renders a footer containing #footercontent with exactly three direct child divs', () => {
		const { container } = render(Footer);

		const footer = container.querySelector('footer');
		expect(footer).not.toBeNull();

		const content = container.querySelector<HTMLElement>('footer #footercontent');
		expect(content).not.toBeNull();

		const directChildren = Array.from(content?.children ?? []);
		expect(directChildren).toHaveLength(3);
		for (const child of directChildren) {
			expect(child.tagName).toBe('DIV');
		}
	});

	it('renders column 1 #copyright with title, tagline icons, copyright year, and open source link', () => {
		const { container } = render(Footer);
		const columns = getColumns(container);
		const copyright = columns[0];

		expect(copyright).toBeDefined();
		expect(copyright.id).toBe('copyright');

		const title = copyright.querySelector<HTMLElement>('#footertitle');
		expect(title).not.toBeNull();
		expect(norm(title?.textContent)).toContain('Wokis');
		// The stray code icon was removed from the title; it belongs to the tagline only.
		expect(title?.querySelector('.fa-code')).toBeNull();
		expect(title?.querySelector('svg')).toBeNull();

		const tagline = findTextContainer(copyright, "Wokis' website");
		expect(tagline).not.toBeNull();
		expect(tagline?.querySelector('.fa-code')).not.toBeNull();
		expect(tagline?.querySelector('.fa-heart')).not.toBeNull();

		const currentYear = new Date().getFullYear();
		expect(norm(copyright.textContent)).toContain(
			`Copyright © 2020 - ${currentYear} Wokis`
		);

		const openSource = Array.from(copyright.querySelectorAll<HTMLAnchorElement>('a')).find(
			(a) => norm(a.textContent) === "I'm open source!"
		);
		expect(openSource).toBeDefined();
		expect(openSource?.getAttribute('href')).toBe('https://github.com/Wikijito7/wokis.es');
	});

	it('renders column 2 with heading "Links" and the five expected link hrefs', () => {
		const { container } = render(Footer);
		const columns = getColumns(container);
		const linksColumn = columns[1];

		expect(linksColumn).toBeDefined();
		expect(findHeading(linksColumn, 'Links')).toBeDefined();

		const anchors = Array.from(linksColumn.querySelectorAll<HTMLAnchorElement>('li a'));
		expect(anchors).toHaveLength(5);
		expect(anchors.map((a) => a.getAttribute('href'))).toEqual([
			'/',
			'/about',
			'/projects',
			'mailto:wokis@wokis.es',
			'https://github.com/Wikijito7'
		]);

		const allAnchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a'));
		expect(allAnchors.filter((a) => a.getAttribute('href') === '/projects.html')).toHaveLength(
			0
		);
		expect(allAnchors.filter((a) => a.getAttribute('href') === '/#about')).toHaveLength(0);
	});

	it("renders column 3 with heading \"Wokis' websites\", four links, and a bold current-site link", () => {
		const { container } = render(Footer);
		const columns = getColumns(container);
		const websitesColumn = columns[2];

		expect(websitesColumn).toBeDefined();
		expect(findHeading(websitesColumn, "Wokis' websites")).toBeDefined();

		const anchors = Array.from(websitesColumn.querySelectorAll<HTMLAnchorElement>('li a'));
		expect(anchors).toHaveLength(4);
		expect(anchors.map((a) => a.getAttribute('href'))).toEqual([
			'https://wokis.es',
			'https://ecibot.wokis.es',
			'https://finance.wokis.es',
			'https://projectalpha.es'
		]);

		// Bold marks the website we are currently on: the Wokis link is emphasized,
		// while the ECIBot link (a different site) is not.
		const wokis = anchors.find((a) => a.getAttribute('href') === 'https://wokis.es');
		expect(wokis).toBeDefined();
		expect(wokis?.querySelector('b, strong')).not.toBeNull();
		expect(norm(wokis?.textContent)).toBe('Wokis');
		expect(wokis?.getAttribute('aria-current')).toBe('page');

		const ecibot = anchors.find(
			(a) => a.getAttribute('href') === 'https://ecibot.wokis.es'
		);
		expect(ecibot).toBeDefined();
		expect(ecibot?.querySelector('b, strong')).toBeNull();
		expect(norm(ecibot?.textContent)).toBe('ECIBot');
		expect(ecibot?.getAttribute('aria-current')).toBeNull();
	});

	it('renders the two icons as inline FA 5.13.0 svg elements', () => {
		const { container } = render(Footer);

		const svgs = Array.from(container.querySelectorAll('svg'));
		expect(svgs).toHaveLength(2);

		const codeIcons = svgs.filter((svg) => svg.classList.contains('fa-code'));
		const heartIcons = svgs.filter((svg) => svg.classList.contains('fa-heart'));
		expect(codeIcons).toHaveLength(1);
		expect(heartIcons).toHaveLength(1);

		for (const svg of codeIcons) {
			expectInlineIcon(svg, 'fa-code', CODE_PATH);
		}
		for (const svg of heartIcons) {
			expectInlineIcon(svg, 'fa-heart', HEART_PATH);
		}

		for (const svg of svgs) {
			expect(svg.getAttribute('fill')).toBe('currentColor');
			expect(svg.getAttribute('aria-hidden')).toBe('true');
			expect(svg.getAttribute('role')).toBeNull();
		}

		// No font-based icons or Font Awesome JS replacement classes remain.
		expect(container.querySelector('i.fas, i.fab')).toBeNull();
		expect(container.querySelectorAll('i')).toHaveLength(0);
		expect(container.querySelector('[class*="svg-inline--fa"]')).toBeNull();
	});

	it('contains no Twitter link or text', () => {
		const { container } = render(Footer);

		const anchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a'));
		expect(anchors.some((a) => /twitter/i.test(a.getAttribute('href') ?? ''))).toBe(false);
		expect(norm(container.textContent)).not.toMatch(/twitter/i);
		expect(container.querySelector('.fa-twitter')).toBeNull();
	});

	it('contains no href="#" placeholders and no Lorem/Ipsum text', () => {
		const { container } = render(Footer);

		const anchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a'));
		expect(anchors.filter((a) => a.getAttribute('href') === '#')).toHaveLength(0);

		const text = norm(container.textContent);
		expect(text).not.toMatch(/lorem/i);
		expect(text).not.toMatch(/ipsum/i);
	});
});

describe('Footer source contract', () => {
	it('uses no font-based <i> icon markup and embeds the exact FA 5.13.0 path data verbatim', () => {
		expect(footerSource).not.toContain('<i class="fas');
		expect(footerSource).not.toContain('<i class="fab');
		expect(footerSource).not.toMatch(/<i[\s>]/);
		expect(footerSource).not.toContain('svg-inline--fa');

		expect(footerSource).toContain(CODE_PATH);
		expect(footerSource).toContain(HEART_PATH);
	});

	it('keeps icon colors on scoped .fa-code/.fa-heart rules and inline-svg sizing rules', () => {
		const codeRule = footerSource.match(/footer\s+:global\(\.fa-code\)\s*\{([^}]*)\}/);
		expect(codeRule, 'missing scoped footer .fa-code color rule').not.toBeNull();
		expect(codeRule?.[1]).toMatch(/color:\s*#40e0d0/i);

		const heartRule = footerSource.match(/footer\s+:global\(\.fa-heart\)\s*\{([^}]*)\}/);
		expect(heartRule, 'missing scoped footer .fa-heart color rule').not.toBeNull();
		expect(heartRule?.[1]).toMatch(/color:\s*#01b05b/i);

		expect(footerSource).toMatch(/height:\s*1em/);
		expect(footerSource).toMatch(/vertical-align:\s*-0\.125em/);
		expect(footerSource).toMatch(/\.fa-code\s*\{[^}]*width:\s*1\.25em/);
	});
});
