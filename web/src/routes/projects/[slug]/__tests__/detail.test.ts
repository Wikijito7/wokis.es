import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import pageSource from '../+page.svelte?raw';
import DetailPage from '../+page.svelte';
import type { Project } from '#lib/types';

const api = vi.hoisted(() => {
	class ApiError extends Error {
		status: number;

		constructor(status: number, message: string) {
			super(message);
			this.name = 'ApiError';
			this.status = status;
		}
	}

	return {
		ApiError,
		getProject: vi.fn(),
		getProjects: vi.fn()
	};
});

vi.mock('#lib/api', () => api);

// `$app/state`'s real `page` is a Svelte 5 reactive proxy, so that reading
// `page.params.slug` inside a `$derived`/`$effect` tracks changes to the route
// param. Mirror that here with Svelte's own `proxy()` helper so navigating
// slug → slug is observable under jsdom. The proxy is exposed through the
// hoisted holder so individual tests can reassign `params.slug`.
const appState = vi.hoisted(() => ({
	page: null as { params: { slug: string } } | null
}));

vi.mock('$app/state', async () => {
	const { proxy } = await import('svelte/internal/client');
	const page = proxy({ params: { slug: 'project-finance' } });
	appState.page = page;
	return { page };
});

const TITLE = 'Project Finance';
const ECIBOT_TITLE = 'ECIBot';
const YEAR = 2024;
const TAGS = ['finance', 'kotlin'];

function makeProject(overrides: Partial<Project> = {}): Project {
	return {
		id: 1,
		slug: 'project-finance',
		title: TITLE,
		featuredTitle: null,
		description: [{ type: 'text', text: 'Short description of the finance project.' }],
		longDescription: [
			{ type: 'text', text: 'Long description of the finance project used as fallback.' }
		],
		image: '/images/finance-hero.png',
		imageAlt: 'Finance dashboard hero',
		gallery: [
			{ image: '/images/finance-gallery-1.png', alt: 'Finance gallery one' },
			{ image: '/images/finance-gallery-2.png', alt: 'Finance gallery two' }
		],
		sections: [
			{ type: 'heading', text: 'Overview' },
			{
				type: 'paragraph',
				segments: [
					{ type: 'text', text: 'A finance project built with ' },
					{ type: 'link', label: 'Kotlin', href: 'https://kotlinlang.org' },
					{ type: 'text', text: 'and Ktor.' }
				]
			},
			{ type: 'heading', text: 'Screenshots' },
			{
				type: 'image',
				image: '/images/finance-block.png',
				alt: 'Finance dashboard screenshot',
				caption: '  Dashboard overview  '
			},
			{
				type: 'quote',
				text: 'Tracking expenses finally made sense.',
				attribution: '  A happy user  '
			}
		],
		year: YEAR,
		languages: [
			{ label: 'Kotlin', className: 'kotlin' },
			{ label: 'Java', className: 'java' }
		],
		tags: TAGS,
		links: [
			{ label: 'Repository', href: 'https://github.com/Wikijito7/project-finance' },
			{ label: 'Website', href: 'https://finance.wokis.es' }
		],
		visible: true,
		featured: false,
		sortOrder: 0,
		...overrides
	};
}

function makeEcibotProject(): Project {
	return makeProject({
		id: 2,
		slug: 'ecibot',
		title: ECIBOT_TITLE,
		description: [{ type: 'text', text: 'ECIBot project description.' }],
		longDescription: [{ type: 'text', text: 'ECIBot long description.' }],
		image: '/images/ecibot-hero.png',
		imageAlt: 'ECIBot hero image',
		gallery: [],
		sections: [
			{ type: 'heading', text: 'ECIBot Overview' },
			{ type: 'paragraph', segments: [{ type: 'text', text: 'ECIBot body copy.' }] }
		],
		year: 2025,
		languages: [],
		tags: ['kotlin', 'discord'],
		links: []
	});
}

function makeOtherProject(id: number, slug: string, title: string, visible = true): Project {
	return makeProject({
		id,
		slug,
		title,
		image: `/images/${slug}.png`,
		imageAlt: `${title} image`,
		visible,
		sortOrder: id
	});
}

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

let consoleErrorSpy: ReturnType<typeof vi.spyOn> | null = null;

beforeEach(() => {
	vi.clearAllMocks();
	// Reset the reactive route param so tests run in isolation.
	appState.page!.params.slug = 'project-finance';
	consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
	api.getProject.mockResolvedValue(makeProject());
	api.getProjects.mockResolvedValue([]);
});

afterEach(() => {
	cleanup();
	consoleErrorSpy?.mockRestore();
	consoleErrorSpy = null;
	document.head.querySelectorAll('meta[name="description"]').forEach((el) => el.remove());
	document.title = '';
});

describe('project detail page', () => {
	it('shows the loading state then the resolved project', async () => {
		const pending = deferred<Project>();
		api.getProject.mockReturnValue(pending.promise);

		const { container } = render(DetailPage);

		expect(screen.getByText('Loading project…')).toBeTruthy();
		expect(api.getProject).toHaveBeenCalledWith('project-finance');

		pending.resolve(makeProject());

		await screen.findByRole('heading', { name: TITLE });
		expect(screen.queryByText('Loading project…')).toBeNull();
		expect(container.querySelector('.col.project.detail-card')).not.toBeNull();
	});

	it('renders the hero title, subtitle and year/tag badges', async () => {
		const { container } = render(DetailPage);

		const heading = await screen.findByRole('heading', { level: 1, name: TITLE });
		expect(heading.classList.contains('center')).toBe(true);
		expect(container.querySelector('header .subtitle')?.textContent?.trim()).toBe(
			'Project details'
		);

		const heroBadges = Array.from(
			container.querySelectorAll('.detail-hero-meta .detail-badge')
		).map((el) => el.textContent?.trim());
		expect(heroBadges).toEqual([String(YEAR), ...TAGS]);
	});

	it('renders the circular hero image with src and alt', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const img = container.querySelector<HTMLImageElement>('.detail-intro img');
		expect(img).not.toBeNull();
		expect(img?.getAttribute('src')).toBe('/images/finance-hero.png');
		expect(img?.getAttribute('alt')).toBe('Finance dashboard hero');
	});

	it('renders sections in order with heading, paragraph, image and quote blocks', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const content = container.querySelector('.detail-content');
		expect(content).not.toBeNull();
		const children = Array.from(content!.children);
		expect(children).toHaveLength(5);

		expect(children[0].matches('h2.detail-heading')).toBe(true);
		expect(children[0].textContent?.trim()).toBe('Overview');

		expect(children[1].matches('p.detail-paragraph')).toBe(true);
		expect(children[1].textContent).toContain('A finance project built with');
		expect(children[1].textContent).toContain('and Ktor.');

		expect(children[2].matches('h2.detail-heading')).toBe(true);
		expect(children[2].textContent?.trim()).toBe('Screenshots');

		expect(children[3].matches('figure.detail-figure')).toBe(true);
		const blockImg = children[3].querySelector<HTMLImageElement>('img.detail-block-image');
		expect(blockImg?.getAttribute('src')).toBe('/images/finance-block.png');
		expect(blockImg?.getAttribute('alt')).toBe('Finance dashboard screenshot');
		expect(blockImg?.getAttribute('loading')).toBe('lazy');
		const caption = children[3].querySelector('.detail-caption');
		expect(caption?.tagName.toLowerCase()).toBe('figcaption');
		expect(caption?.textContent).toBe('Dashboard overview');

		expect(children[4].matches('blockquote.detail-quote')).toBe(true);
		expect(children[4].querySelector('p')?.textContent).toBe(
			'Tracking expenses finally made sense.'
		);
		expect(children[4].querySelector('cite')?.textContent).toBe('A happy user');
	});

	it('renders paragraph link segments as anchors opening in a new tab', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const anchor = container.querySelector<HTMLAnchorElement>('.detail-paragraph a');
		expect(anchor).not.toBeNull();
		expect(anchor?.textContent).toBe('Kotlin');
		expect(anchor?.getAttribute('href')).toBe('https://kotlinlang.org');
		expect(anchor?.getAttribute('target')).toBe('_blank');
	});

	it('renders the gallery images with src and alt', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const imgs = Array.from(container.querySelectorAll<HTMLImageElement>('.detail-gallery img'));
		expect(imgs).toHaveLength(2);
		expect(imgs[0].getAttribute('src')).toBe('/images/finance-gallery-1.png');
		expect(imgs[0].getAttribute('alt')).toBe('Finance gallery one');
		expect(imgs[1].getAttribute('src')).toBe('/images/finance-gallery-2.png');
		expect(imgs[1].getAttribute('alt')).toBe('Finance gallery two');
	});

	it('renders language dots with class names and labels', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const dots = Array.from(container.querySelectorAll('.langs .row-langs'));
		expect(dots).toHaveLength(2);
		expect(dots[0].querySelector('.circle')?.classList.contains('kotlin')).toBe(true);
		expect(dots[0].querySelector('p')?.textContent).toBe('Kotlin');
		expect(dots[1].querySelector('.circle')?.classList.contains('java')).toBe(true);
		expect(dots[1].querySelector('p')?.textContent).toBe('Java');
	});

	it('renders project links with target="_blank"', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const links = Array.from(
			container.querySelectorAll<HTMLAnchorElement>('.detail-links a')
		);
		expect(links).toHaveLength(2);
		expect(links[0].textContent).toBe('Repository');
		expect(links[0].getAttribute('href')).toBe(
			'https://github.com/Wikijito7/project-finance'
		);
		expect(links[0].getAttribute('target')).toBe('_blank');
		expect(links[1].textContent).toBe('Website');
		expect(links[1].getAttribute('href')).toBe('https://finance.wokis.es');
		expect(links[1].getAttribute('target')).toBe('_blank');
	});

	it('renders a back link to /projects inside the article', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const back = container.querySelector<HTMLAnchorElement>('article a.detail-back');
		expect(back).not.toBeNull();
		expect(back?.getAttribute('href')).toBe('/projects');
		expect(back?.textContent?.trim()).toBe('← Back to projects');
	});

	it('sets the document title and meta description from the first paragraph', async () => {
		render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		await waitFor(() => {
			expect(document.title).toBe(`${TITLE} | Wokis`);
		});
		const meta = document.head.querySelector('meta[name="description"]');
		expect(meta).not.toBeNull();
		expect(meta?.getAttribute('content')).toBe(
			'A finance project built with Kotlin and Ktor.'
		);
	});

	it('falls back to longDescription when sections are empty', async () => {
		api.getProject.mockResolvedValue(
			makeProject({
				sections: [],
				longDescription: [{ type: 'text', text: 'Fallback long description text.' }]
			})
		);
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		expect(container.querySelector('.detail-content')).toBeNull();
		const fallback = container.querySelector('p.text-project');
		expect(fallback?.textContent).toBe('Fallback long description text.');
	});

	it('does not render longDescription when sections are present', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		expect(container.querySelector('.detail-content')).not.toBeNull();
		expect(container.textContent).not.toContain('Long description of the finance project');
	});

	it('renders up to 3 other visible projects under More projects', async () => {
		api.getProjects.mockResolvedValue([
			makeProject({ id: 1, slug: 'project-finance', title: TITLE, visible: true }),
			makeOtherProject(2, 'project-ecibot', 'Project ECIBot', true),
			makeOtherProject(3, 'project-alpha', 'Project Alpha', true),
			makeOtherProject(4, 'project-secret', 'Project Secret', false),
			makeOtherProject(5, 'project-fourth', 'Project Fourth', true),
			makeOtherProject(6, 'project-fifth', 'Project Fifth', true)
		]);

		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });
		await screen.findByRole('heading', { level: 2, name: 'More projects' });

		await waitFor(() => {
			expect(container.querySelectorAll('a.detail-more-link')).toHaveLength(3);
		});

		const links = Array.from(container.querySelectorAll<HTMLAnchorElement>('.detail-more a'));
		const hrefs = links.map((a) => a.getAttribute('href'));
		expect(hrefs).toEqual([
			'/projects/project-ecibot',
			'/projects/project-alpha',
			'/projects/project-fourth'
		]);
		expect(links.map((a) => a.textContent?.trim())).toEqual([
			'Project ECIBot',
			'Project Alpha',
			'Project Fourth'
		]);
		expect(links[0].querySelector('img')?.getAttribute('alt')).toBe('Project ECIBot image');
		expect(container.querySelector('.detail-more')?.textContent).not.toContain('Project Secret');
		expect(container.querySelector('.detail-more')?.textContent).not.toContain('Project Finance');
		expect(container.querySelector('.detail-more')?.textContent).not.toContain('Project Fifth');
	});

	it('omits the More projects section when there are no other visible projects', async () => {
		api.getProjects.mockResolvedValue([
			makeProject({ id: 1, slug: 'project-finance', title: TITLE, visible: true })
		]);
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });
		await waitFor(() => expect(api.getProjects).toHaveBeenCalledTimes(1));

		expect(container.querySelector('.detail-more')).toBeNull();
	});

	it('renders a friendly not-found state with back link on a 404 ApiError', async () => {
		api.getProject.mockRejectedValue(new api.ApiError(404, 'Project not found'));

		const { container } = render(DetailPage);

		await screen.findByText(
			'This project could not be found. It may have been removed or the link may be incorrect.'
		);
		expect(container.querySelector('.col.project.detail-card')).toBeNull();
		expect(container.querySelector('.detail-more')).toBeNull();
		const back = container.querySelector<HTMLAnchorElement>('.detail-state a.detail-back');
		expect(back).not.toBeNull();
		expect(back?.getAttribute('href')).toBe('/projects');
		expect(back?.textContent?.trim()).toBe('← Back to projects');
	});

	it('renders a generic error state with back link on non-404 failures', async () => {
		api.getProject.mockRejectedValue(new Error('Database unavailable'));

		const { container } = render(DetailPage);

		await screen.findByText(
			'Something went wrong while loading this project: Database unavailable'
		);
		expect(container.querySelector('.col.project.detail-card')).toBeNull();
		const back = container.querySelector<HTMLAnchorElement>('.detail-state a.detail-back');
		expect(back).not.toBeNull();
		expect(back?.getAttribute('href')).toBe('/projects');
	});

	it('treats non-ApiError 404-like failures as generic errors', async () => {
		api.getProject.mockRejectedValue({ status: 404, message: 'not api error' });

		const { container } = render(DetailPage);

		await screen.findByText(
			'Something went wrong while loading this project: Unexpected error'
		);
		expect(container.querySelector('.detail-state a.detail-back')?.getAttribute('href')).toBe(
			'/projects'
		);
	});

	it('keeps XSS-style paragraph text literal and injects no DOM', async () => {
		const payload = '<script>window.__xss = 1</script><img src="x" onerror="alert(1)">';
		api.getProject.mockResolvedValue(
			makeProject({
				sections: [{ type: 'paragraph', segments: [{ type: 'text', text: payload }] }]
			})
		);

		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const paragraph = container.querySelector('.detail-paragraph');
		expect(paragraph).not.toBeNull();
		expect(paragraph?.textContent).toBe(payload);
		expect(paragraph?.children).toHaveLength(0);
		expect(container.querySelector('script')).toBeNull();
		// No inline event handler attributes anywhere (e.g. onerror/onclick injection).
		const elementsWithHandlers = Array.from(container.querySelectorAll('*')).filter(
			(el) => el.hasAttribute('onerror') || el.hasAttribute('onclick')
		);
		expect(elementsWithHandlers).toHaveLength(0);
		// The only <img> elements are the legitimate fixture images: the hero
		// image and the two gallery images (this fixture overrides sections, so
		// there is no image section block). The injected payload img src="x" must
		// not appear.
		const imgSrcs = Array.from(container.querySelectorAll<HTMLImageElement>('img')).map((img) =>
			img.getAttribute('src')
		);
		expect(imgSrcs).toEqual([
			'/images/finance-hero.png',
			'/images/finance-gallery-1.png',
			'/images/finance-gallery-2.png'
		]);
		expect(container.querySelector('img[src="x"]')).toBeNull();
		expect((window as unknown as Record<string, unknown>).__xss).toBeUndefined();
	});

	it('does not use {@html} in the detail page source', () => {
		expect(pageSource).not.toContain('{@html');
	});

	it('refetches and renders the new project when the route slug param changes', async () => {
		api.getProject.mockImplementation((slug: string) =>
			Promise.resolve(slug === 'ecibot' ? makeEcibotProject() : makeProject())
		);

		render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });
		expect(api.getProject).toHaveBeenCalledWith('project-finance');

		appState.page!.params.slug = 'ecibot';

		await screen.findByRole('heading', { level: 1, name: ECIBOT_TITLE });
		expect(api.getProject).toHaveBeenCalledWith('ecibot');
		expect(screen.queryByRole('heading', { level: 1, name: TITLE })).toBeNull();
		expect(screen.getByRole('heading', { level: 2, name: 'ECIBot Overview' })).toBeTruthy();
		expect(screen.getByText('ECIBot body copy.')).toBeTruthy();
		expect(screen.queryByRole('heading', { level: 2, name: 'Overview' })).toBeNull();
		expect(document.title).toBe(`${ECIBOT_TITLE} | Wokis`);
	});

	it('ignores a stale response from the previous slug after the param changes', async () => {
		const firstRequest = deferred<Project>();
		const secondRequest = deferred<Project>();
		api.getProject.mockImplementation((slug: string) =>
			slug === 'ecibot' ? secondRequest.promise : firstRequest.promise
		);

		render(DetailPage);
		await waitFor(() => expect(api.getProject).toHaveBeenCalledWith('project-finance'));

		appState.page!.params.slug = 'ecibot';
		await waitFor(() => expect(api.getProject).toHaveBeenCalledWith('ecibot'));

		secondRequest.resolve(makeEcibotProject());
		await screen.findByRole('heading', { level: 1, name: ECIBOT_TITLE });

		// The slow response for the previous slug arrives late and must not overwrite the new page.
		firstRequest.resolve(makeProject());
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(screen.getByRole('heading', { level: 1, name: ECIBOT_TITLE })).toBeTruthy();
		expect(screen.queryByRole('heading', { level: 1, name: TITLE })).toBeNull();
		expect(screen.getByRole('heading', { level: 2, name: 'ECIBot Overview' })).toBeTruthy();
		expect(screen.queryByRole('heading', { level: 2, name: 'Overview' })).toBeNull();
	});
});
