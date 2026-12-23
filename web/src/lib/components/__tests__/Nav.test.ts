import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import Nav from '../Nav.svelte';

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
