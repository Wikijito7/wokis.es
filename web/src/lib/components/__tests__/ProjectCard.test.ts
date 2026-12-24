import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import cardSource from '../ProjectCard.svelte?raw';
import ProjectCard from '../ProjectCard.svelte';
import type { Project } from '#lib/types';

// Vitest disables CSS processing by default (test.css is false), so `?raw` imports of
// stylesheet.css resolve to an empty module. Read the file verbatim from disk instead; the
// module specifier is computed so svelte-check needs no @types/node while Node's fs is used
// at test runtime only. The SHA-256 of static/css/stylesheet.css is still verified by the
// QA artifact gate.
type FsModule = { readFileSync(path: string, encoding: 'utf8'): string };
const fsModuleName = ['node', 'fs'].join(':');
const { readFileSync: readUtf8File } = (await import(
	/* @vite-ignore */ fsModuleName
)) as FsModule;
// Capture import.meta.url in a variable so Vite doesn't rewrite the file URL via its asset
// import.meta.url transform into a public-origin URL.
const moduleUrl = import.meta.url;
const stylesheetPath = new URL('../../../../static/css/stylesheet.css', moduleUrl);
const stylesheetSource = readUtf8File(decodeURIComponent(stylesheetPath.pathname), 'utf8');

const baseProject: Project = {
	id: 1,
	slug: 'wokis-network',
	title: 'Wokis Network',
	featuredTitle: 'Featured Wokis Network',
	description: [
		{ type: 'text', text: 'A personal network built with ' },
		{ type: 'link', label: 'Kotlin', href: 'https://kotlinlang.org' },
		{ type: 'text', text: ' and Ktor.' }
	],
	longDescription: [],
	image: '/images/wokis.png',
	imageAlt: 'Wokis Network logo',
	gallery: [],
	sections: [
		{ type: 'heading', text: 'Overview' },
		{ type: 'paragraph', segments: [{ type: 'text', text: 'A personal network project.' }] }
	],
	year: 2024,
	languages: [
		{ label: 'Kotlin', className: 'kotlin' },
		{ label: 'Java', className: 'java' }
	],
	tags: [],
	links: [
		{ label: 'Repository', href: 'https://github.com/Wikijito7/wokis.es' },
		{ label: 'Website', href: 'https://wokis.es' }
	],
	visible: true,
	featured: true,
	sortOrder: 1
};

function makeProject(overrides: Partial<Project> = {}): Project {
	return { ...baseProject, ...overrides };
}

afterEach(() => {
	cleanup();
});

describe('ProjectCard', () => {
	it('renders project.title inside .title-project by default', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const title = container.querySelector('.title-project');
		expect(title).not.toBeNull();
		expect(title?.textContent?.trim()).toBe('Wokis Network');
	});

	it('ignores project.featuredTitle when no displayTitle is passed', () => {
		const { container } = render(ProjectCard, {
			props: { project: makeProject({ featuredTitle: 'Should Not Appear' }) }
		});

		expect(container.querySelector('.title-project')?.textContent?.trim()).toBe('Wokis Network');
	});

	it('renders the displayTitle override when passed', () => {
		const { container } = render(ProjectCard, {
			props: { project: makeProject(), displayTitle: 'Custom Featured Title' }
		});

		expect(container.querySelector('.title-project')?.textContent?.trim()).toBe(
			'Custom Featured Title'
		);
	});

	it('renders the project image with src and alt', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const img = container.querySelector('img');
		expect(img).not.toBeNull();
		expect(img?.getAttribute('src')).toBe('/images/wokis.png');
		expect(img?.getAttribute('alt')).toBe('Wokis Network logo');
	});

	it('omits the image element when project.image is empty', () => {
		const { container } = render(ProjectCard, {
			props: { project: makeProject({ image: '' }) }
		});

		expect(container.querySelector('img')).toBeNull();
	});

	it('renders a language dot with its className class and label', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const dots = container.querySelectorAll('.row-langs .circle');
		expect(dots).toHaveLength(2);
		expect(dots[0].classList.contains('circle')).toBe(true);
		expect(dots[0].classList.contains('kotlin')).toBe(true);
		expect(dots[0].parentElement?.querySelector('p')?.textContent).toBe('Kotlin');
		expect(dots[1].classList.contains('java')).toBe(true);
		expect(dots[1].parentElement?.querySelector('p')?.textContent).toBe('Java');
	});

	it('renders no language dots when languages is empty', () => {
		const { container } = render(ProjectCard, {
			props: { project: makeProject({ languages: [] }) }
		});

		expect(container.querySelectorAll('.row-langs .circle')).toHaveLength(0);
	});

	it('renders links as anchors with target="_blank", href, and label', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const anchors = Array.from(
			container.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')
		).filter((a) =>
			['Repository', 'Website'].includes(a.textContent?.trim() ?? '')
		);

		expect(anchors).toHaveLength(2);

		const repo = anchors.find((a) => a.textContent?.trim() === 'Repository');
		expect(repo?.getAttribute('href')).toBe('https://github.com/Wikijito7/wokis.es');
		expect(repo?.getAttribute('target')).toBe('_blank');

		const site = anchors.find((a) => a.textContent?.trim() === 'Website');
		expect(site?.getAttribute('href')).toBe('https://wokis.es');
		expect(site?.getAttribute('target')).toBe('_blank');
	});

	it('renders description text segments as text and link segments as anchors', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const description = container.querySelector('.text-project');
		expect(description).not.toBeNull();
		expect(description?.textContent).toContain('A personal network built with');
		expect(description?.textContent).toContain('and Ktor.');

		const anchor = description?.querySelector<HTMLAnchorElement>('a');
		expect(anchor).not.toBeNull();
		expect(anchor?.textContent).toBe('Kotlin');
		expect(anchor?.getAttribute('href')).toBe('https://kotlinlang.org');
		expect(anchor?.getAttribute('target')).toBe('_blank');
	});

	it('renders description text segments safely without injecting HTML', () => {
		const payload = '<script>alert("xss")</script><img src=x onerror="alert(1)">';
		const { container } = render(ProjectCard, {
			props: {
				project: makeProject({
					description: [
						{ type: 'text', text: 'Before ' },
						{ type: 'text', text: payload },
						{ type: 'text', text: ' after' }
					]
				})
			}
		});

		const description = container.querySelector('.text-project');
		expect(description).not.toBeNull();
		expect(description?.textContent).toContain(payload);
		expect(description?.textContent).toContain('Before');
		expect(description?.textContent).toContain('after');

		expect(container.querySelector('script')).toBeNull();
		expect(description?.querySelector('img')).toBeNull();
		expect(description?.querySelector('a')).toBeNull();
	});

	it('links the project title to /projects/<encoded slug>', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const title = container.querySelector('.title-project');
		const link = title?.querySelector<HTMLAnchorElement>('a.project-title-link');
		expect(link).not.toBeNull();
		expect(link?.getAttribute('href')).toBe('/projects/wokis-network');
		expect(link?.textContent?.trim()).toBe('Wokis Network');

		cleanup();
		const encoded = render(ProjectCard, {
			props: { project: makeProject({ slug: 'wokis network/2024' }) }
		});
		const encodedLink = encoded.container.querySelector<HTMLAnchorElement>(
			'.title-project a.project-title-link'
		);
		expect(encodedLink?.getAttribute('href')).toBe('/projects/wokis%20network%2F2024');
	});

	it('applies the project-title-link class to the title anchor', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const link = container.querySelector<HTMLAnchorElement>('.title-project a');
		expect(link).not.toBeNull();
		expect(link?.classList.contains('project-title-link')).toBe(true);
	});

	it('does not expose the card root as a link and card body clicks do not throw', async () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const card = container.querySelector<HTMLElement>('.col.project');
		expect(card).not.toBeNull();
		expect(card?.hasAttribute('role')).toBe(false);
		expect(card?.hasAttribute('tabindex')).toBe(false);

		// Navigation is purely native via the title anchor's stretched ::after overlay.
		// jsdom does not perform hit-testing for pseudo-elements, so we only verify that
		// clicking the card body has no throwing handler (no goto enhancement remains).
		const description = container.querySelector<HTMLElement>('.text-project');
		expect(description).not.toBeNull();
		await fireEvent.click(description!);
	});

	it('keeps inner links individually clickable with their own href and target', async () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const descriptionLink = container.querySelector<HTMLAnchorElement>('.text-project a');
		expect(descriptionLink).not.toBeNull();
		expect(descriptionLink?.textContent).toBe('Kotlin');
		expect(descriptionLink?.getAttribute('href')).toBe('https://kotlinlang.org');
		expect(descriptionLink?.getAttribute('target')).toBe('_blank');
		await fireEvent.click(descriptionLink!);

		const linkRowLink = container.querySelector<HTMLAnchorElement>(
			'.row-project a[href="https://github.com/Wikijito7/wokis.es"]'
		);
		expect(linkRowLink).not.toBeNull();
		expect(linkRowLink?.textContent?.trim()).toBe('Repository');
		expect(linkRowLink?.getAttribute('target')).toBe('_blank');
		await fireEvent.click(linkRowLink!);

		const innerLinks = container.querySelectorAll<HTMLAnchorElement>(
			'.row-project a:not(.project-title-link)'
		);
		expect(innerLinks.length).toBeGreaterThanOrEqual(2);
		expect(Array.from(innerLinks).every((a) => a.hasAttribute('href'))).toBe(true);
	});

	it('exposes the title anchor as the sole real navigation link', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const card = container.querySelector<HTMLElement>('.col.project');
		expect(card).not.toBeNull();
		expect(card?.hasAttribute('role')).toBe(false);
		expect(card?.hasAttribute('tabindex')).toBe(false);

		const titleLink = container.querySelector<HTMLAnchorElement>('.project-title-link');
		expect(titleLink).not.toBeNull();
		expect(titleLink?.getAttribute('href')).toBe('/projects/wokis-network');
		expect(titleLink?.textContent?.trim()).toBe('Wokis Network');

		const projectLinks = container.querySelectorAll<HTMLAnchorElement>(
			'a[href="/projects/wokis-network"]'
		);
		expect(projectLinks).toHaveLength(1);
	});

	it('applies the project-clickable cursor class only when the project has a slug', () => {
		const { container } = render(ProjectCard, { props: { project: makeProject() } });

		const card = container.querySelector<HTMLElement>('.col.project');
		expect(card).not.toBeNull();
		expect(card?.classList.contains('project-clickable')).toBe(true);

		cleanup();
		const noSlug = render(ProjectCard, {
			props: { project: makeProject({ slug: '' }) }
		});
		const noSlugCard = noSlug.container.querySelector<HTMLElement>('.col.project');
		expect(noSlugCard).not.toBeNull();
		expect(noSlugCard?.classList.contains('project-clickable')).toBe(false);
	});

	// jsdom cannot resolve computed :hover styles, so the hover contract is verified
	// against the component source text and the verbatim global stylesheet.
	it('does not underline the card title on hover and overrides the global a:hover underline', () => {
		const globalHoverRule = stylesheetSource.match(/(^|\n)\s*a:hover\s*\{([^}]*)\}/);
		expect(globalHoverRule).not.toBeNull();
		expect(globalHoverRule?.[2]).toMatch(/text-decoration\s*:\s*underline/);

		const hoverRule = cardSource.match(/\.project-title-link:hover\s*\{([^}]*)\}/);
		expect(hoverRule).not.toBeNull();
		const hoverBody = hoverRule?.[1] ?? '';
		expect(hoverBody).not.toMatch(/text-decoration\s*:\s*underline/);
		// .project-title-link:hover (0,2,0) has higher specificity than global a:hover (0,1,1).
		expect(hoverBody).toMatch(/text-decoration\s*:\s*none/);

		expect(cardSource).not.toMatch(
			/\.project-title-link[^{]*\{[^}]*text-decoration\s*:\s*underline/
		);
	});

	it('stretches .text-project to the full card width without centering its text', () => {
		const stretchRule = cardSource.match(
			/\.project\s*:global\(\s*\.text-project\s*\)\s*\{([^}]*)\}/
		);
		expect(stretchRule).not.toBeNull();
		const body = stretchRule?.[1] ?? '';
		expect(body).toMatch(/align-self\s*:\s*stretch/);
		// The fix must only stretch the description box; it must not alter text alignment.
		expect(body).not.toMatch(/text-align\s*:/);
		expect(cardSource).not.toMatch(/text-align\s*:\s*center/);
	});

	it('preserves pointer cursor, focus-visible ring, stretched-link overlay, and verbatim global stylesheet', () => {
		expect(cardSource).toMatch(/cursor\s*:\s*pointer/);

		const focusRule = cardSource.match(/\.project-title-link:focus-visible\s*\{([^}]*)\}/);
		expect(focusRule).not.toBeNull();
		expect(focusRule?.[1]).toMatch(/outline\s*:/);

		const afterRule = cardSource.match(/\.project-title-link::after\s*\{([^}]*)\}/);
		expect(afterRule).not.toBeNull();
		expect(afterRule?.[1]).toMatch(/content\s*:\s*['"]{2}/);
		expect(afterRule?.[1]).toMatch(/position\s*:\s*absolute/);
		expect(afterRule?.[1]).toMatch(/inset\s*:\s*0/);

		// The verbatim stylesheet is read from disk; the SHA-256 of static/css/stylesheet.css
		// is verified verbatim by the QA artifact gate, not here.
		expect(stylesheetSource.length).toBeGreaterThan(0);
		expect(stylesheetSource).toMatch(
			/(^|\n)\s*a:hover\s*\{[^}]*text-decoration\s*:\s*underline/
		);
		expect(stylesheetSource).toMatch(/(^|\n)\s*\.circle\s*\{/);
		expect(stylesheetSource).not.toMatch(/twitter/i);
	});
});
