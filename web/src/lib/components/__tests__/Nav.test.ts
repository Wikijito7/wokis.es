import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import Nav from '../Nav.svelte';
import navSource from '../Nav.svelte?raw';

// Canonical Font Awesome Free 5.13.0 path data (solid/list-ul and brands/github).
const LIST_UL_PATH =
	'M48 48a48 48 0 1 0 48 48 48 48 0 0 0-48-48zm0 160a48 48 0 1 0 48 48 48 48 0 0 0-48-48zm0 160a48 48 0 1 0 48 48 48 48 0 0 0-48-48zm448 16H176a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h320a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16zm0-320H176a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h320a16 16 0 0 0 16-16V80a16 16 0 0 0-16-16zm0 160H176a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h320a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16z';
const GITHUB_PATH =
	'M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z';

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function setInnerWidth(width: number) {
	Object.defineProperty(window, 'innerWidth', {
		configurable: true,
		writable: true,
		value: width
	});
}

function getNavlists(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll('.navlist')) as HTMLElement[];
}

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

describe('Nav', () => {
	beforeEach(() => {
		setInnerWidth(1280);
	});

	afterEach(() => {
		cleanup();
		if (originalInnerWidth) {
			Object.defineProperty(window, 'innerWidth', originalInnerWidth);
		}
	});

	it('renders all expected navigation links', () => {
		const { container } = render(Nav);

		const links = Array.from(container.querySelectorAll('a')).filter(
			(a) => (a as HTMLAnchorElement).getAttribute('href') !== null
		) as HTMLAnchorElement[];
		const hrefs = links.map((a) => a.getAttribute('href'));

		expect(hrefs).toContain('/');
		expect(hrefs).toContain('/about');
		expect(hrefs).not.toContain('/#about');
		expect(hrefs).toContain('/projects');
		expect(hrefs).not.toContain('/projects.html');
		expect(hrefs.some((h) => /twitter/i.test(h ?? ''))).toBe(false);
		expect(hrefs).toContain('https://github.com/Wikijito7');
		expect(hrefs).toContain('mailto:wokis@wokis.es');

		expect(screen.getByText('Home')).toBeTruthy();
		expect(screen.getByText('About me')).toBeTruthy();
		expect(screen.getByText('Projects')).toBeTruthy();
		expect(screen.queryByText(/Twitter/i)).toBeNull();
		expect(screen.getByText(/Github/)).toBeTruthy();
		const contactLinks = screen.getAllByText('Contact me');
		expect(contactLinks.length).toBeGreaterThanOrEqual(1);
		for (const contact of contactLinks) {
			expect(contact.closest('a')?.getAttribute('href')).toBe('mailto:wokis@wokis.es');
		}
	});

	it('does not render any Twitter link or text', () => {
		const { container } = render(Nav);

		const anchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a'));
		expect(anchors.some((a) => /twitter/i.test(a.getAttribute('href') ?? ''))).toBe(false);
		expect(screen.queryByText(/Twitter/i)).toBeNull();
		expect(container.querySelector('.fa-twitter')).toBeNull();
	});

	it('renders the hamburger and Github icons as inline FA 5.13.0 svg elements', () => {
		const { container } = render(Nav);

		const toggle = container.querySelector('#lista');
		expect(toggle).not.toBeNull();
		const hamburger = toggle?.querySelector('svg#icon') ?? null;
		expect(hamburger?.id).toBe('icon');
		expectInlineIcon(hamburger, 'fa-list-ul', LIST_UL_PATH);

		const githubLink = container.querySelector<HTMLAnchorElement>(
			'a[href="https://github.com/Wikijito7"]'
		);
		expect(githubLink).not.toBeNull();
		const github = githubLink?.querySelector('svg.fa-github') ?? null;
		expectInlineIcon(github, 'fa-github', GITHUB_PATH);

		// No font-based icons or Font Awesome JS replacement classes remain.
		expect(container.querySelector('i.fas, i.fab')).toBeNull();
		expect(container.querySelectorAll('i')).toHaveLength(0);
		expect(container.querySelector('[class*="svg-inline--fa"]')).toBeNull();
		expect(container.querySelectorAll('svg')).toHaveLength(2);
	});

	it('starts with all .navlist elements invisible', () => {
		const { container } = render(Nav);
		const navlists = getNavlists(container);

		expect(navlists.length).toBeGreaterThan(0);
		for (const el of navlists) {
			expect(el.classList.contains('invisible')).toBe(true);
			expect(el.classList.contains('visible')).toBe(false);
		}
	});

	it('toggles .navlist elements visible and back on repeated #lista clicks at innerWidth = 390', async () => {
		setInnerWidth(390);
		const { container } = render(Nav);
		const toggle = container.querySelector('#lista') as HTMLElement;
		expect(toggle).toBeTruthy();
		const navlists = getNavlists(container);

		await fireEvent.click(toggle);
		for (const el of navlists) {
			expect(el.classList.contains('visible')).toBe(true);
			expect(el.classList.contains('invisible')).toBe(false);
		}

		await fireEvent.click(toggle);
		for (const el of navlists) {
			expect(el.classList.contains('invisible')).toBe(true);
			expect(el.classList.contains('visible')).toBe(false);
		}
	});

	it('does NOT toggle .navlist elements when innerWidth = 1280', async () => {
		setInnerWidth(1280);
		const { container } = render(Nav);
		const toggle = container.querySelector('#lista') as HTMLElement;
		const navlists = getNavlists(container);

		await fireEvent.click(toggle);
		for (const el of navlists) {
			expect(el.classList.contains('invisible')).toBe(true);
			expect(el.classList.contains('visible')).toBe(false);
		}
	});

	it('toggles at exactly innerWidth = 885 because the guard is strictly > 885 (actual behavior)', async () => {
		setInnerWidth(885);
		const { container } = render(Nav);
		const toggle = container.querySelector('#lista') as HTMLElement;
		const navlists = getNavlists(container);

		await fireEvent.click(toggle);
		for (const el of navlists) {
			expect(el.classList.contains('visible')).toBe(true);
			expect(el.classList.contains('invisible')).toBe(false);
		}

		await fireEvent.click(toggle);
		for (const el of navlists) {
			expect(el.classList.contains('invisible')).toBe(true);
			expect(el.classList.contains('visible')).toBe(false);
		}
	});
});

describe('Nav source contract', () => {
	it('uses no font-based <i> icon markup and embeds the exact FA 5.13.0 path data verbatim', () => {
		expect(navSource).not.toContain('<i class="fas');
		expect(navSource).not.toContain('<i class="fab');
		expect(navSource).not.toMatch(/<i[\s>]/);
		expect(navSource).not.toContain('svg-inline--fa');

		expect(navSource).toContain(LIST_UL_PATH);
		expect(navSource).toContain(GITHUB_PATH);
	});
});
