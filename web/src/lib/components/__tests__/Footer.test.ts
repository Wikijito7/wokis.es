import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import Footer from '../Footer.svelte';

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
		expect(title?.querySelector('.fa-code')).not.toBeNull();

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
