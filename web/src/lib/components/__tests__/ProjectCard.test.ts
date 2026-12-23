import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ProjectCard from '../ProjectCard.svelte';
import type { Project } from '#lib/types';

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
});
