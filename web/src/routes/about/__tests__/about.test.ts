import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import AboutPage from '../+page.svelte';
import pageSource from '../+page.svelte?raw';

function norm(text: string | null | undefined): string {
	return (text ?? '').replace(/\s+/g, ' ').trim();
}

function anchors(root: ParentNode): HTMLAnchorElement[] {
	return Array.from(root.querySelectorAll<HTMLAnchorElement>('a'));
}

afterEach(() => {
	cleanup();
});

describe('About page', () => {
	it('renders the hero header with an "About me" heading and subtitle inside main', () => {
		const { container } = render(AboutPage);

		const main = container.querySelector('main');
		expect(main).not.toBeNull();

		const header = main?.querySelector<HTMLElement>('header#about');
		expect(header).not.toBeNull();
		expect(header?.tagName).toBe('HEADER');

		const heading = header?.querySelector<HTMLElement>('h1.center');
		expect(heading).not.toBeNull();
		expect(norm(heading?.textContent)).toBe('About me');

		const subtitle = header?.querySelector<HTMLElement>('.subtitle');
		expect(subtitle).not.toBeNull();
		expect(norm(subtitle?.textContent).length).toBeGreaterThan(0);
	});

	it('renders exactly two svg.wave waves (green before the cards and dark after them)', () => {
		const { container } = render(AboutPage);

		const main = container.querySelector('main');
		expect(main).not.toBeNull();

		const waves = Array.from(main?.querySelectorAll<SVGElement>('svg.wave') ?? []);
		expect(waves).toHaveLength(2);

		for (const wave of waves) {
			const path = wave.querySelector('path');
			expect(path).not.toBeNull();
			expect((path?.getAttribute('d') ?? '').length).toBeGreaterThan(0);
		}

		const gradients = waves.map((wave) =>
			wave.querySelector('path')?.getAttribute('fill')
		);
		expect(gradients).toContain('url(#sw-gradient-0)');
		expect(gradients).toContain('url(#sw-gradient-1)');
	});

	it('renders the Footer with exactly three column divs', () => {
		const { container } = render(AboutPage);

		const footer = container.querySelector('footer');
		expect(footer).not.toBeNull();

		const content = footer?.querySelector<HTMLElement>('#footercontent');
		expect(content).not.toBeNull();

		const columns = Array.from(content?.children ?? []).filter(
			(child): child is HTMLElement => child.tagName === 'DIV'
		);
		expect(columns).toHaveLength(3);
		expect(footer?.querySelectorAll('#footercontent > div')).toHaveLength(3);
	});

	it('renders the bio reusing the real hero text', () => {
		const { container } = render(AboutPage);

		const bio = container.querySelector<HTMLElement>('main .about-bio');
		expect(bio).not.toBeNull();

		const text = norm(bio?.textContent);
		expect(text).toContain('Cristian');
		expect(text).toContain('cats');
		expect(text).toContain('Space');
		expect(text).toContain('backend systems');
		expect(text).toMatch(/I'm Wokis!/);
		expect(text).not.toMatch(/lorem/i);
		expect(text).not.toMatch(/ipsum/i);
	});

	it('renders the skills section with .circle language dots for all five languages', () => {
		const { container } = render(AboutPage);

		const circles = Array.from(container.querySelectorAll<HTMLElement>('.circle'));
		expect(circles).toHaveLength(5);

		const classes = circles.map((circle) => Array.from(circle.classList));
		for (const expected of ['java', 'python', 'kotlin', 'javascript', 'sass']) {
			expect(
				circles.some((circle) => circle.classList.contains(expected)),
				`expected a .circle.${expected} element`
			).toBe(true);
		}
		expect(classes.every((classList) => classList.includes('circle'))).toBe(true);

		const mainText = norm(container.querySelector('main')?.textContent);
		expect(mainText).toContain('Kotlin');
		expect(mainText).toContain('Java');
		expect(mainText).toContain('Python');
		expect(mainText).toContain('JavaScript');
		expect(mainText).toContain('SASS');
	});

	it('renders timeline entries linking to /projects/<slug> and never to href="#"', () => {
		const { container } = render(AboutPage);

		const items = Array.from(container.querySelectorAll<HTMLElement>('.timeline-item'));
		expect(items.length).toBeGreaterThanOrEqual(2);

		const projectLinks = anchors(container).filter((a) =>
			(a.getAttribute('href') ?? '').startsWith('/projects/')
		);
		const projectHrefs = Array.from(
			new Set(projectLinks.map((a) => a.getAttribute('href') ?? ''))
		);
		expect(projectHrefs.length).toBeGreaterThanOrEqual(2);
		for (const href of projectHrefs) {
			expect(href).toMatch(/^\/projects\/[a-z0-9-]+$/);
		}

		for (const item of items) {
			const link = item.querySelector<HTMLAnchorElement>('.timeline-title a');
			expect(link).not.toBeNull();
			expect(link?.getAttribute('href')).toMatch(/^\/projects\/[a-z0-9-]+$/);
			expect(norm(link?.textContent).length).toBeGreaterThan(0);
		}

		const hashLinks = anchors(container).filter((a) => a.getAttribute('href') === '#');
		expect(hashLinks).toHaveLength(0);
		const scriptLinks = anchors(container).filter((a) =>
			(a.getAttribute('href') ?? '').trim().toLowerCase().startsWith('javascript:')
		);
		expect(scriptLinks).toHaveLength(0);
	});

	it('renders the social links for Twitter, Github, email and the open-source repo', () => {
		const { container } = render(AboutPage);

		const socials = container.querySelector<HTMLElement>('main .about-socials');
		expect(socials).not.toBeNull();

		const hrefs = anchors(socials!).map((a) => a.getAttribute('href'));
		expect(hrefs).toContain('https://twitter.com/WokisHere');
		expect(hrefs).toContain('https://github.com/Wikijito7');
		expect(hrefs).toContain('mailto:wokis@wokis.es');
		expect(hrefs).toContain('https://github.com/Wikijito7/wokis.es');

		const twitter = anchors(socials!).find(
			(a) => a.getAttribute('href') === 'https://twitter.com/WokisHere'
		);
		expect(twitter?.getAttribute('target')).toBe('_blank');
		expect(twitter?.getAttribute('rel')).toContain('noopener');
	});

	it('renders the <svelte:head> title and a non-empty meta description', () => {
		render(AboutPage);

		expect(document.title).toBe('About me | Wokis');

		const meta = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
		expect(meta).not.toBeNull();
		const description = norm(meta?.content);
		expect(description.length).toBeGreaterThan(0);
		expect(description).toContain('Wokis');
		expect(description).toContain('Cristian');
		expect(description).not.toMatch(/lorem/i);
		expect(description).not.toMatch(/ipsum/i);
	});

	it('keeps rendered content literal with no injected scripts, handlers or {@html}', () => {
		const { container } = render(AboutPage);

		expect(container.querySelectorAll('script')).toHaveLength(0);

		for (const element of Array.from(container.querySelectorAll('*'))) {
			for (const attr of Array.from(element.attributes)) {
				expect(attr.name.toLowerCase().startsWith('on')).toBe(false);
			}
		}

		// The bio and timeline text is rendered as text nodes by Svelte, not markup.
		const main = container.querySelector('main');
		expect(main?.innerHTML ?? '').not.toContain('<script');
		expect(main?.innerHTML ?? '').not.toContain('onerror');

		expect(pageSource).not.toContain('{@html');
		expect(pageSource).not.toMatch(/href\s*=\s*["']#["']/);
	});
});
