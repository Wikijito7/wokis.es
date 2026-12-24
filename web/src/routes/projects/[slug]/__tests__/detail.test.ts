import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import pageSource from '../+page.svelte?raw';
import DetailPage from '../+page.svelte';
import type { GalleryImage, Project } from '#lib/types';

// Vitest disables CSS processing by default (test.css is false), so `?raw` imports of
// stylesheet.css resolve to an empty module. Read the file verbatim from disk instead; the
// module specifier is computed so svelte-check needs no @types/node while Node's fs is used
// at test runtime only. The relative path goes five levels up from
// web/src/routes/projects/[slug]/__tests__/ to web/.
type FsModule = { readFileSync(path: string, encoding: 'utf8'): string };
const fsModuleName = ['node', 'fs'].join(':');
const { readFileSync: readUtf8File } = (await import(
	/* @vite-ignore */ fsModuleName
)) as FsModule;
// Capture import.meta.url in a variable so Vite doesn't rewrite the file URL via its asset
// import.meta.url transform into a public-origin URL.
const moduleUrl = import.meta.url;
const stylesheetPath = new URL('../../../../../static/css/stylesheet.css', moduleUrl);
const stylesheetSource = readUtf8File(decodeURIComponent(stylesheetPath.pathname), 'utf8');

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
const DESCRIPTION_TEXT = 'Short description of the finance project.';

function makeProject(overrides: Partial<Project> = {}): Project {
	return {
		id: 1,
		slug: 'project-finance',
		title: TITLE,
		featuredTitle: null,
		description: [{ type: 'text', text: DESCRIPTION_TEXT }],
		longDescription: [
			{ type: 'text', text: 'Long description of the finance project used as fallback.' }
		],
		image: '/images/finance-hero.png',
		imageAlt: 'Finance dashboard hero',
		gallery: [
			{ image: '/images/finance-gallery-1.png', alt: 'Finance gallery one' },
			{ image: '/images/finance-gallery-2.png', alt: 'Finance gallery two' },
			{ image: '/images/finance-gallery-3.png', alt: 'Finance gallery three' }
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
		gallery: [
			{ image: '/images/ecibot-gallery-1.png', alt: 'ECIBot gallery one' },
			{ image: '/images/ecibot-gallery-2.png', alt: 'ECIBot gallery two' }
		],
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

function norm(text: string | null | undefined): string {
	return (text ?? '').replace(/\s+/g, ' ').trim();
}

function normalizedColor(value: string): string {
	const probe = document.createElement('span');
	probe.style.backgroundColor = value;
	return probe.style.backgroundColor;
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

// Top-level (column-0) rule in the shared stylesheet, so nested media overrides
// or `#header-projects` selectors cannot satisfy the check by accident.
function topLevelRule(source: string, selector: string): string | null {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = source.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
	return match ? match[1] : null;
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

		const loadingState = container.querySelector('.detail-state');
		expect(loadingState).not.toBeNull();
		expect(loadingState?.getAttribute('aria-live')).toBe('polite');
		expect(screen.getByText('Loading project…')).toBeTruthy();
		expect(api.getProject).toHaveBeenCalledWith('project-finance');

		pending.resolve(makeProject());

		await screen.findByRole('heading', { level: 1, name: TITLE });
		expect(screen.queryByText('Loading project…')).toBeNull();
		expect(container.querySelector('.detail-state')).toBeNull();
		// Flat detail content replaces the loading state.
		expect(container.querySelector('.detail-content')).not.toBeNull();
		expect(container.querySelector('.detail-paragraph')).not.toBeNull();
	});

	it('renders the V9 hero with the project title, description line and flat facts', async () => {
		const { container } = render(DetailPage);

		const heading = await screen.findByRole('heading', { level: 1, name: TITLE });
		expect(heading.classList.contains('center')).toBe(false);
		expect(container.querySelector('#header-projects')).toBeNull();
		expect(pageSource).not.toContain('header-projects');

		const header = container.querySelector('main > header');
		expect(header).not.toBeNull();

		const hero = header!.querySelector('.hero');
		expect(hero).not.toBeNull();
		const heroText = hero!.querySelector('.hero-text');
		expect(heroText).not.toBeNull();

		const heroHeading = heroText!.querySelector('h1');
		expect(heroHeading).not.toBeNull();
		expect(norm(heroHeading!.textContent)).toBe(TITLE);

		// The hero line is the seeded project description, not a generic subtitle.
		const heroLine = heroText!.querySelector('.hero-line');
		expect(heroLine).not.toBeNull();
		expect(norm(heroLine!.textContent)).toBe(DESCRIPTION_TEXT);
		expect(norm(header!.querySelector('.subtitle')?.textContent)).not.toBe('Project details');

		// Flat facts rows: Year / Languages (LangDot) / Tags as comma text, no badge pills.
		const facts = container.querySelector('.detail-facts');
		expect(facts).not.toBeNull();
		const factsText = norm(facts!.textContent);
		expect(factsText).toContain('Year');
		expect(factsText).toContain(String(YEAR));
		expect(factsText).toContain('Kotlin');
		expect(factsText).toContain('Java');
		expect(factsText).toContain(TAGS.join(', '));

		const dots = Array.from(facts!.querySelectorAll('.row-langs'));
		expect(dots).toHaveLength(2);
		expect(dots[0].querySelector('.circle')?.classList.contains('kotlin')).toBe(true);
		expect(norm(dots[0].querySelector('p')?.textContent)).toBe('Kotlin');
		expect(dots[1].querySelector('.circle')?.classList.contains('java')).toBe(true);
		expect(norm(dots[1].querySelector('p')?.textContent)).toBe('Java');

		expect(container.querySelector('.detail-badge')).toBeNull();
		expect(pageSource).not.toContain('detail-badge');

		// The whole header is the V9 green hero: no old detail-hero markup.
		expect(pageSource).not.toContain('detail-hero');
	});

	it('renders the 350px ringless avatar in the hero with src and alt', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const img = container.querySelector<HTMLImageElement>('header .avatar');
		expect(img).not.toBeNull();
		expect(img?.getAttribute('src')).toBe('/images/finance-hero.png');
		expect(img?.getAttribute('alt')).toBe('Finance dashboard hero');
		expect(img?.closest('.detail-container')).toBeNull();
		expect(img?.closest('.hero')).not.toBeNull();
		expect(container.querySelector('.detail-intro')).toBeNull();

		// Source-level CSS: 350px avatar, circular, no ring/shadow/crop box.
		const avatarRule = cssRule(pageSource, 'header .avatar');
		expect(avatarRule).toMatch(/width:\s*350px/);
		expect(avatarRule).toMatch(/border-radius:\s*50%/);
		expect(avatarRule).toMatch(/border:\s*0\b/);
		expect(avatarRule).not.toMatch(/box-shadow|outline/);
		// Square avatar with scale-down letterboxes non-square logos (mirrors the
		// projects-side card) instead of stretching/clipping them in the circle.
		expect(avatarRule).toMatch(/height:\s*350px/);
		expect(avatarRule).toMatch(/object-fit:\s*scale-down/);
		expect(avatarRule).not.toMatch(/object-fit:\s*cover/);

		// Mobile override shrinks the square avatar to 250px without reverting to auto height.
		const mediaStart = pageSource.indexOf('@media');
		expect(mediaStart).toBeGreaterThanOrEqual(0);
		const mediaSource = pageSource.slice(mediaStart);
		const mobileAvatarRule = cssRule(mediaSource, 'header .avatar');
		expect(mobileAvatarRule).toMatch(/width:\s*250px/);
		expect(mobileAvatarRule).toMatch(/height:\s*250px/);
		expect(mobileAvatarRule).not.toMatch(/height:\s*auto/);
	});

	it('renders sections in order with heading, paragraph, image and quote blocks', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const content = container.querySelector('.detail-content');
		expect(content).not.toBeNull();
		const children = Array.from(content!.children);
		expect(children).toHaveLength(5);

		expect(children[0].matches('h2.detail-heading, h3.detail-heading')).toBe(true);
		expect(norm(children[0].textContent)).toBe('Overview');

		expect(children[1].matches('p.detail-paragraph')).toBe(true);
		expect(children[1].textContent).toContain('A finance project built with');
		expect(children[1].textContent).toContain('and Ktor.');

		expect(children[2].matches('h2.detail-heading, h3.detail-heading')).toBe(true);
		expect(norm(children[2].textContent)).toBe('Screenshots');

		expect(children[3].matches('figure.detail-figure')).toBe(true);
		const blockImg = children[3].querySelector<HTMLImageElement>('img.detail-block-image');
		expect(blockImg?.getAttribute('src')).toBe('/images/finance-block.png');
		expect(blockImg?.getAttribute('alt')).toBe('Finance dashboard screenshot');
		expect(blockImg?.getAttribute('loading')).toBe('lazy');
		const caption = children[3].querySelector('.detail-caption');
		expect(caption?.tagName.toLowerCase()).toBe('figcaption');
		expect(norm(caption?.textContent)).toBe('Dashboard overview');

		// Flat quote: italic text with attribution, left rule, no mint box.
		expect(children[4].matches('blockquote.detail-quote')).toBe(true);
		expect(norm(children[4].querySelector('p')?.textContent)).toBe(
			'Tracking expenses finally made sense.'
		);
		expect(norm(children[4].querySelector('cite')?.textContent)).toBe('A happy user');

		const quoteRule = cssRule(pageSource, '.detail-quote');
		expect(quoteRule).toMatch(/border-left:\s*2px solid var\(--card_border\)/);
		expect(quoteRule).not.toMatch(/#f4f9f6|#eaf7ef/);
		const quoteBackground = quoteRule.match(/background(?:-color)?\s*:\s*([^;]+);/);
		if (quoteBackground) {
			expect(quoteBackground[1].trim()).toMatch(/^(?:transparent|none)$/);
		}
		expect(pageSource).not.toContain('#f4f9f6');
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

	it('renders the gallery as a labelled horizontal strip after the initial content', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const article = container.querySelector('.detail-article');
		expect(article).not.toBeNull();
		const gallerySection = article!.querySelector('section.detail-section.detail-gallery-section');
		expect(gallerySection).not.toBeNull();

		// The gallery sits after the introductory content (the sections/prose chunk)
		// and before the Details facts section, not at the top of the article.
		const articleChildren = Array.from(article!.children);
		const galleryIndex = articleChildren.indexOf(gallerySection!);
		expect(galleryIndex).toBeGreaterThan(0);
		expect(article!.firstElementChild).not.toBe(gallerySection);

		const contentSection = article!
			.querySelector('.detail-content')
			?.closest('section.detail-section');
		expect(contentSection).not.toBeNull();
		const contentIndex = articleChildren.indexOf(contentSection!);
		expect(contentIndex).toBeGreaterThanOrEqual(0);
		expect(galleryIndex).toBeGreaterThan(contentIndex);
		const overviewHeading = contentSection!.querySelector('h2.detail-heading');
		expect(norm(overviewHeading?.textContent)).toBe('Overview');

		const detailsSection = Array.from(
			article!.querySelectorAll('section.detail-section')
		).find((section) => norm(section.querySelector('h2.detail-heading')?.textContent) === 'Details');
		expect(detailsSection).not.toBeNull();
		expect(detailsSection!.querySelector('.detail-facts')).not.toBeNull();
		const detailsIndex = articleChildren.indexOf(detailsSection!);
		expect(detailsIndex).toBeGreaterThan(galleryIndex);

		const heading = gallerySection!.querySelector('h2.detail-heading');
		expect(norm(heading?.textContent)).toBe('Gallery');

		const strip = gallerySection!.querySelector('.detail-gallery-strip');
		expect(strip).not.toBeNull();
		expect(strip?.getAttribute('role')).toBe('group');
		expect(strip?.getAttribute('aria-label')).toBe('Project images');
		expect(screen.getByRole('group', { name: 'Project images' })).toBeTruthy();

		const items = Array.from(strip!.querySelectorAll<HTMLButtonElement>('.detail-gallery-item'));
		expect(items).toHaveLength(3);
		items.forEach((item, index) => {
			expect(item.tagName).toBe('BUTTON');
			expect(item.getAttribute('type')).toBe('button');
			expect(item.getAttribute('aria-label')).toBe(`Open screenshot ${index + 1} of 3`);
		});

		const shots = Array.from(strip!.querySelectorAll<HTMLImageElement>('.detail-gallery-shot'));
		expect(shots).toHaveLength(3);
		expect(shots.map((shot) => shot.getAttribute('src'))).toEqual([
			'/images/finance-gallery-1.png',
			'/images/finance-gallery-2.png',
			'/images/finance-gallery-3.png'
		]);
		expect(shots.map((shot) => shot.getAttribute('alt'))).toEqual([
			'Finance gallery one',
			'Finance gallery two',
			'Finance gallery three'
		]);
		// Strip shots are visible immediately and uploads have no intrinsic
		// dimensions, so they load eagerly (no loading="lazy").
		for (const shot of shots) {
			expect(shot.getAttribute('loading')).toBeNull();
		}

		// The old carousel and single-image gallery markup is gone for good.
		expect(container.querySelector('.detail-carousel')).toBeNull();
		expect(container.querySelector('.detail-gallery')).toBeNull();
		expect(pageSource).not.toContain('detail-carousel');
		expect(pageSource).not.toContain('detail-gallery-thumb');
	});

	it('falls back to "Project screenshot" alt for gallery entries and lightbox images with an empty alt', async () => {
		const gallery: GalleryImage[] = [
			{ image: '/images/fallback-one.png', alt: '' },
			{ image: '/images/fallback-two.png', alt: 'Real gallery alt' },
			{ image: '/images/fallback-three.png', alt: '' }
		];
		api.getProject.mockResolvedValue(makeProject({ gallery }));

		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const shots = Array.from(
			container.querySelectorAll<HTMLImageElement>('.detail-gallery-shot')
		);
		expect(shots).toHaveLength(3);
		expect(shots.map((shot) => shot.getAttribute('alt'))).toEqual([
			'Project screenshot',
			'Real gallery alt',
			'Project screenshot'
		]);
		// Visible strip shots load eagerly; no loading attribute.
		for (const shot of shots) {
			expect(shot.getAttribute('loading')).toBeNull();
		}

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		await fireEvent.click(items[0]);

		const lightboxImage = () =>
			container.querySelector<HTMLImageElement>('.detail-lightbox-image');
		expect(lightboxImage()?.getAttribute('src')).toBe('/images/fallback-one.png');
		expect(lightboxImage()?.getAttribute('alt')).toBe('Project screenshot');

		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('button[aria-label="Next image"]')!
		);
		expect(lightboxImage()?.getAttribute('src')).toBe('/images/fallback-two.png');
		expect(lightboxImage()?.getAttribute('alt')).toBe('Real gallery alt');
	});

	it('adds width/height to lazy block and eager gallery images for known static /img paths only', async () => {
		api.getProject.mockResolvedValue(
			makeProject({
				sections: [
					{
						type: 'image',
						image: '/img/projectfinance.png',
						alt: 'Static block screenshot',
						caption: ''
					},
					{
						type: 'image',
						image: '/api/uploads/unknown-block.png',
						alt: 'Uploaded block screenshot',
						caption: ''
					}
				],
				gallery: [
					{ image: '/img/projectfinance.png', alt: 'Static gallery one' },
					{ image: '/api/uploads/unknown-gallery.png', alt: 'Uploaded gallery two' }
				]
			})
		);
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const blockImages = Array.from(
			container.querySelectorAll<HTMLImageElement>('img.detail-block-image')
		);
		expect(blockImages).toHaveLength(2);
		const [knownBlock, uploadedBlock] = blockImages;
		expect(knownBlock.getAttribute('src')).toBe('/img/projectfinance.png');
		expect(knownBlock.getAttribute('width')).toBe('192');
		expect(knownBlock.getAttribute('height')).toBe('192');
		expect(knownBlock.getAttribute('loading')).toBe('lazy');
		expect(uploadedBlock.getAttribute('src')).toBe('/api/uploads/unknown-block.png');
		expect(uploadedBlock.getAttribute('width')).toBeNull();
		expect(uploadedBlock.getAttribute('height')).toBeNull();
		expect(uploadedBlock.getAttribute('loading')).toBe('lazy');

		const shots = Array.from(
			container.querySelectorAll<HTMLImageElement>('.detail-gallery-shot')
		);
		expect(shots).toHaveLength(2);
		const [knownShot, uploadedShot] = shots;
		expect(knownShot.getAttribute('src')).toBe('/img/projectfinance.png');
		expect(knownShot.getAttribute('width')).toBe('192');
		expect(knownShot.getAttribute('height')).toBe('192');
		// Strip shots are visible immediately: eager, no loading attribute.
		expect(knownShot.getAttribute('loading')).toBeNull();
		expect(uploadedShot.getAttribute('src')).toBe('/api/uploads/unknown-gallery.png');
		expect(uploadedShot.getAttribute('width')).toBeNull();
		expect(uploadedShot.getAttribute('height')).toBeNull();
		expect(uploadedShot.getAttribute('loading')).toBeNull();
	});

	it('renders a single-image gallery as one strip item that opens the lightbox', async () => {
		api.getProject.mockResolvedValue(
			makeProject({ gallery: [{ image: '/images/solo.png', alt: 'Solo shot' }] })
		);
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		expect(items).toHaveLength(1);
		expect(items[0].getAttribute('aria-label')).toBe('Open screenshot 1 of 1');
		const shot = items[0].querySelector<HTMLImageElement>('.detail-gallery-shot');
		expect(shot?.getAttribute('src')).toBe('/images/solo.png');
		expect(shot?.getAttribute('alt')).toBe('Solo shot');
		// Visible strip shots load eagerly; no loading attribute.
		expect(shot?.getAttribute('loading')).toBeNull();

		await fireEvent.click(items[0]);
		expect(norm(container.querySelector('.detail-lightbox-counter')?.textContent)).toBe('1 / 1');
		expect(
			container.querySelector<HTMLButtonElement>('button[aria-label="Previous image"]')?.disabled
		).toBe(true);
		expect(
			container.querySelector<HTMLButtonElement>('button[aria-label="Next image"]')?.disabled
		).toBe(true);
	});

	it('opens the lightbox dialog from a gallery item with counter, close and arrow buttons', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		expect(container.querySelector('.detail-lightbox')).toBeNull();
		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		await fireEvent.click(items[0]);

		const dialog = container.querySelector('.detail-lightbox');
		expect(dialog).not.toBeNull();
		expect(dialog?.getAttribute('role')).toBe('dialog');
		expect(dialog?.getAttribute('aria-modal')).toBe('true');
		expect(dialog?.getAttribute('aria-label')).toBe('Gallery image');
		expect(screen.getByRole('dialog', { name: 'Gallery image' })).toBeTruthy();

		const counter = dialog!.querySelector('.detail-lightbox-counter');
		expect(norm(counter?.textContent)).toBe('1 / 3');
		expect(counter?.getAttribute('aria-live')).toBe('polite');

		const close = dialog!.querySelector<HTMLButtonElement>('.detail-lightbox-close');
		expect(close?.tagName).toBe('BUTTON');
		expect(close?.getAttribute('type')).toBe('button');
		expect(close?.getAttribute('aria-label')).toBe('Close');
		expect(norm(close?.textContent)).toBe('Close');

		const previous = dialog!.querySelector<HTMLButtonElement>(
			'button[aria-label="Previous image"]'
		);
		const next = dialog!.querySelector<HTMLButtonElement>('button[aria-label="Next image"]');
		expect(previous).not.toBeNull();
		expect(next).not.toBeNull();
		expect(previous?.getAttribute('type')).toBe('button');
		expect(next?.getAttribute('type')).toBe('button');
		expect(previous?.getAttribute('aria-label')).toBe('Previous image');
		expect(next?.getAttribute('aria-label')).toBe('Next image');
		expect(previous?.disabled).toBe(true);
		expect(next?.disabled).toBe(false);

		const active = dialog!.querySelector<HTMLImageElement>('.detail-lightbox-image');
		expect(active?.getAttribute('src')).toBe('/images/finance-gallery-1.png');
		expect(active?.getAttribute('alt')).toBe('Finance gallery one');

		// Every lightbox control is a native button, including the always-present arrows.
		const buttons = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('button'));
		expect(buttons).toHaveLength(3);
		for (const button of buttons) {
			expect(button.tagName).toBe('BUTTON');
			expect(button.getAttribute('type')).toBe('button');
		}
	});

	it('navigates the lightbox with Next/Previous and clamps at both ends', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });
		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('.detail-gallery-item')!
		);

		const counter = () => norm(container.querySelector('.detail-lightbox-counter')?.textContent);
		const active = () =>
			container.querySelector<HTMLImageElement>('.detail-lightbox-image');
		const previous = () =>
			container.querySelector<HTMLButtonElement>('button[aria-label="Previous image"]')!;
		const next = () =>
			container.querySelector<HTMLButtonElement>('button[aria-label="Next image"]')!;

		// At the first image, Previous is disabled and clicking it is a no-op.
		expect(previous().disabled).toBe(true);
		await fireEvent.click(previous());
		expect(counter()).toBe('1 / 3');
		expect(active()?.getAttribute('src')).toBe('/images/finance-gallery-1.png');

		await fireEvent.click(next());
		expect(counter()).toBe('2 / 3');
		expect(active()?.getAttribute('src')).toBe('/images/finance-gallery-2.png');
		expect(active()?.getAttribute('alt')).toBe('Finance gallery two');
		expect(previous().disabled).toBe(false);
		expect(next().disabled).toBe(false);

		await fireEvent.click(next());
		expect(counter()).toBe('3 / 3');
		expect(active()?.getAttribute('src')).toBe('/images/finance-gallery-3.png');
		expect(next().disabled).toBe(true);

		// At the last image, Next is disabled and clicking it is a no-op (no wrap).
		await fireEvent.click(next());
		expect(counter()).toBe('3 / 3');
		expect(active()?.getAttribute('src')).toBe('/images/finance-gallery-3.png');
		expect(previous().disabled).toBe(false);

		await fireEvent.click(previous());
		expect(counter()).toBe('2 / 3');
		expect(active()?.getAttribute('src')).toBe('/images/finance-gallery-2.png');
	});

	it('closes the lightbox with the Close button', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });
		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('.detail-gallery-item')!
		);
		expect(container.querySelector('.detail-lightbox')).not.toBeNull();

		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('.detail-lightbox-close')!
		);
		expect(container.querySelector('.detail-lightbox')).toBeNull();
		expect(screen.queryByRole('dialog', { name: 'Gallery image' })).toBeNull();
	});

	it('closes the lightbox on Escape and navigates with ArrowLeft/ArrowRight when open', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		// Keys do nothing while the lightbox is closed.
		await fireEvent.keyDown(window, { key: 'ArrowRight' });
		expect(container.querySelector('.detail-lightbox')).toBeNull();

		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('.detail-gallery-item')!
		);
		const counter = () => norm(container.querySelector('.detail-lightbox-counter')?.textContent);

		await fireEvent.keyDown(window, { key: 'ArrowRight' });
		expect(counter()).toBe('2 / 3');
		expect(
			container.querySelector<HTMLImageElement>('.detail-lightbox-image')?.getAttribute('src')
		).toBe('/images/finance-gallery-2.png');

		await fireEvent.keyDown(window, { key: 'ArrowLeft' });
		expect(counter()).toBe('1 / 3');

		// ArrowLeft clamps at the first image; ArrowRight clamps at the last.
		await fireEvent.keyDown(window, { key: 'ArrowLeft' });
		expect(counter()).toBe('1 / 3');
		await fireEvent.keyDown(window, { key: 'ArrowRight' });
		await fireEvent.keyDown(window, { key: 'ArrowRight' });
		await fireEvent.keyDown(window, { key: 'ArrowRight' });
		expect(counter()).toBe('3 / 3');

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(container.querySelector('.detail-lightbox')).toBeNull();
	});

	it('moves focus to the Close button when the lightbox opens', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		items[0].focus();
		await fireEvent.click(items[0]);

		await waitFor(() => {
			expect(document.activeElement).toBe(
				container.querySelector('.detail-lightbox-close')
			);
		});

		const dialog = container.querySelector('.detail-lightbox');
		expect(dialog?.getAttribute('role')).toBe('dialog');
		expect(dialog?.getAttribute('aria-modal')).toBe('true');
	});

	it('returns focus to the triggering gallery item when the Close button closes the lightbox', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		items[1].focus();
		await fireEvent.click(items[1]);

		await waitFor(() => {
			expect(document.activeElement).toBe(
				container.querySelector('.detail-lightbox-close')
			);
		});

		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('.detail-lightbox-close')!
		);

		await waitFor(() => {
			expect(container.querySelector('.detail-lightbox')).toBeNull();
			expect(document.activeElement).toBe(items[1]);
		});
	});

	it('returns focus to the triggering gallery item when Escape closes the lightbox', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		items[2].focus();
		await fireEvent.click(items[2]);

		await waitFor(() => {
			expect(document.activeElement).toBe(
				container.querySelector('.detail-lightbox-close')
			);
		});

		window.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
		);

		await waitFor(() => {
			expect(container.querySelector('.detail-lightbox')).toBeNull();
			expect(document.activeElement).toBe(items[2]);
		});
	});

	it('returns focus to the clicked gallery item after Escape without pre-focusing it', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		// Simulate Safari not focusing a button on mouse click: focus stays on body.
		document.body.focus();
		expect(document.activeElement).not.toBe(items[1]);

		await fireEvent.click(items[1]);

		await waitFor(() => {
			expect(document.activeElement).toBe(
				container.querySelector('.detail-lightbox-close')
			);
		});

		window.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
		);

		await waitFor(() => {
			expect(container.querySelector('.detail-lightbox')).toBeNull();
			expect(document.activeElement).toBe(items[1]);
		});
	});

	it('wraps Tab focus inside the open lightbox', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const items = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		items[0].focus();
		await fireEvent.click(items[0]);

		const close = () =>
			container.querySelector<HTMLButtonElement>('.detail-lightbox-close')!;
		const next = () =>
			container.querySelector<HTMLButtonElement>('button[aria-label="Next image"]')!;

		await waitFor(() => {
			expect(document.activeElement).toBe(close());
		});

		// Tab from the last enabled button wraps to the first enabled button (Close).
		next().focus();
		const tabForward = new KeyboardEvent('keydown', {
			key: 'Tab',
			bubbles: true,
			cancelable: true
		});
		window.dispatchEvent(tabForward);
		expect(tabForward.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(close());

		// Shift+Tab from the first enabled button wraps to the last enabled button.
		close().focus();
		const tabBackward = new KeyboardEvent('keydown', {
			key: 'Tab',
			shiftKey: true,
			bubbles: true,
			cancelable: true
		});
		window.dispatchEvent(tabBackward);
		expect(tabBackward.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(next());
	});

	it('ignores lightbox keys while the lightbox is closed', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		for (const key of ['Escape', 'Tab']) {
			const event = new KeyboardEvent('keydown', {
				key,
				bubbles: true,
				cancelable: true
			});
			window.dispatchEvent(event);
			expect(event.defaultPrevented).toBe(false);
		}
		expect(container.querySelector('.detail-lightbox')).toBeNull();
	});

	it('styles the gallery strip, flat items and naturally sized shots', () => {
		const stripRule = cssRule(pageSource, '.detail-gallery-strip');
		expect(stripRule).toMatch(/display:\s*flex/);
		expect(stripRule).toMatch(/flex-flow:\s*row nowrap/);
		expect(stripRule).toMatch(/gap:\s*0\.9em/);
		expect(stripRule).toMatch(/overflow-x:\s*auto/);
		expect(stripRule).toMatch(/width:\s*100%/);
		expect(stripRule).toMatch(/min-width:\s*0/);
		expect(stripRule).toMatch(/padding-bottom:\s*0\.5em/);

		const itemRule = cssRule(pageSource, '.detail-gallery-item');
		expect(itemRule).not.toMatch(/box-shadow|transform|transition|animation/);

		const shotRule = cssRule(pageSource, '.detail-gallery-shot');
		expect(shotRule).toMatch(/display:\s*block/);
		expect(shotRule).toMatch(/width:\s*auto/);
		expect(shotRule).toMatch(/height:\s*auto/);
		expect(shotRule).toMatch(/max-width:\s*100%/);
		expect(shotRule).toMatch(/max-height:\s*24em/);
		expect(shotRule).toMatch(/object-fit:\s*contain/);
		expect(shotRule).toMatch(/border:\s*1px solid var\(--card_border\)/);
		expect(shotRule).toMatch(/border-radius:\s*0\.75em/);
		expect(shotRule).not.toMatch(/(?<!max-)width:\s*100%/);
	});

	it('styles the lightbox as a fixed non-scrolling overlay with a fully visible contained image and no banned tokens', () => {
		const lightboxRule = cssRule(pageSource, '.detail-lightbox');
		expect(lightboxRule).toMatch(/position:\s*fixed/);
		expect(lightboxRule).toMatch(/inset:\s*0/);
		expect(lightboxRule).toMatch(/z-index:\s*3/);
		expect(lightboxRule).toMatch(/background:\s*#1b1f24/);
		expect(lightboxRule).toMatch(/display:\s*flex/);
		expect(lightboxRule).toMatch(/flex-flow:\s*column/);
		expect(lightboxRule).toMatch(/overflow:\s*hidden/);

		// The bar is fixed-size while the nav fills the remaining column height; its
		// stretch gives the body a definite height so the image's max-height: 100%
		// resolves and the image never overlaps the green bar (no overlay scroll).
		const barRule = cssRule(pageSource, '.detail-lightbox-bar');
		expect(barRule).toMatch(/flex:\s*0 0 auto/);

		const navRule = cssRule(pageSource, '.detail-lightbox-nav');
		expect(navRule).toMatch(/align-items:\s*stretch/);

		const arrowRule = cssRule(pageSource, '.detail-lightbox-arrow');
		expect(arrowRule).toMatch(/align-self:\s*center/);

		const bodyRule = cssRule(pageSource, '.detail-lightbox-body');
		expect(bodyRule).toMatch(/flex:\s*1/);
		expect(bodyRule).toMatch(/min-height:\s*0/);
		expect(bodyRule).toMatch(/overflow:\s*hidden/);
		expect(bodyRule).toMatch(/align-self:\s*stretch/);
		expect(bodyRule).toMatch(/display:\s*flex/);
		expect(bodyRule).toMatch(/align-items:\s*center/);
		expect(bodyRule).toMatch(/justify-content:\s*center/);
		expect(bodyRule).toMatch(/padding:\s*1em/);

		const imageRule = cssRule(pageSource, '.detail-lightbox-image');
		expect(imageRule).toMatch(/max-width:\s*100%/);
		expect(imageRule).toMatch(/max-height:\s*100%/);
		expect(imageRule).toMatch(/object-fit:\s*contain/);
		expect(imageRule).toMatch(/width:\s*auto/);
		expect(imageRule).toMatch(/height:\s*auto/);

		const galleryLightboxCss = cssRulesMatching(
			pageSource,
			/\.detail-gallery|\.detail-lightbox/
		).join('\n');
		expect(galleryLightboxCss.length).toBeGreaterThan(0);
		expect(galleryLightboxCss).not.toMatch(
			/box-shadow|transform|transition|animation|keyframes|border-radius:\s*999px/i
		);
		expect(galleryLightboxCss).not.toMatch(/#eaf7ef|#f4f9f6|--secondarycolor/i);

		// Source-level: no timers, no Svelte style:/class: directives, no inline styles,
		// no raw HTML and keyboard handling wired through svelte:window.
		expect(pageSource).not.toMatch(/\bsetInterval\b|\bsetTimeout\b|\brequestAnimationFrame\b/);
		expect(pageSource).not.toMatch(/(?:^|\s)(?:class|style):[A-Za-z_]/m);
		expect(pageSource).not.toMatch(/\sstyle=/);
		expect(pageSource).not.toContain('{@html');
		expect(pageSource).toMatch(/<svelte:window\s+onkeydown=\{handleKeydown\}\s*\/>/);

		// Visible gallery shots load eagerly (uploads have no intrinsic dimensions),
		// so the shot tag must not carry loading="lazy".
		const shotTag = pageSource.match(/<img\b[^>]*class="detail-gallery-shot"[^>]*>/);
		expect(shotTag).not.toBeNull();
		expect(shotTag![0]).not.toMatch(/\bloading=/);
	});

	it('renders language dots with class names and labels', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const dots = Array.from(container.querySelectorAll('.detail-facts .row-langs'));
		expect(dots).toHaveLength(2);
		expect(dots[0].querySelector('.circle')?.classList.contains('kotlin')).toBe(true);
		expect(dots[0].querySelector('p')?.textContent).toBe('Kotlin');
		expect(dots[1].querySelector('.circle')?.classList.contains('java')).toBe(true);
		expect(dots[1].querySelector('p')?.textContent).toBe('Java');
	});

	it('renders project links with target="_blank" and rel="noopener noreferrer"', async () => {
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
		for (const link of links) {
			const rel = (link.getAttribute('rel') ?? '').split(/\s+/);
			expect(rel).toContain('noopener');
			expect(rel).toContain('noreferrer');
		}

		// Flat rules: no boxed link rows, shadows or divider rules on the links
		// list itself.
		const linkRules = cssRulesMatching(pageSource, /\.detail-links/);
		expect(linkRules.length).toBeGreaterThan(0);
		for (const body of linkRules) {
			expect(body).not.toMatch(/box-shadow|background|border-radius/);
			expect(body).not.toMatch(/border-top/);
			expect(body).not.toMatch(/border-bottom/);
		}

		// The removed hr lines are pinned by name on `.detail-link-row`: no bottom
		// rule and no `border` shorthand divider can return there.
		const linkRowRules = cssRulesMatching(pageSource, /\.detail-link-row/);
		expect(linkRowRules.length).toBeGreaterThan(0);
		for (const body of linkRowRules) {
			expect(body).not.toMatch(/border-bottom/);
			expect(body).not.toMatch(/border-top/);
			expect(body).not.toMatch(/\bborder\s*:/);
		}
	});

	it('omits the article back link while keeping the state back links', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		expect(container.querySelector('.detail-article a.detail-back')).toBeNull();
		expect(container.querySelector('.detail-container a.detail-back')).toBeNull();
		expect(norm(container.querySelector('.detail-article')?.textContent)).not.toContain(
			'Back to projects'
		);
		// The 404/error state back links are still present in the source.
		expect(pageSource).toContain('class="detail-back"');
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

	it('clips the meta description to 160 characters', async () => {
		const longParagraph = 'A'.repeat(220);
		api.getProject.mockResolvedValue(
			makeProject({
				sections: [
					{
						type: 'paragraph',
						segments: [{ type: 'text', text: longParagraph }]
					}
				]
			})
		);

		render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		await waitFor(() => {
			const meta = document.head.querySelector('meta[name="description"]');
			expect(meta).not.toBeNull();
			expect(meta?.getAttribute('content')).toBe('A'.repeat(160));
		});
	});

	it('falls back to "Project details" hero line and meta description when copy is empty', async () => {
		api.getProject.mockResolvedValue(
			makeProject({
				description: [],
				longDescription: [],
				sections: []
			})
		);

		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		expect(norm(container.querySelector('.hero-line')?.textContent)).toBe('Project details');
		await waitFor(() => {
			expect(
				document.head.querySelector('meta[name="description"]')?.getAttribute('content')
			).toBe('Project details from Wokis.');
		});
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
		const fallback = Array.from(container.querySelectorAll('p')).find(
			(p) => norm(p.textContent) === 'Fallback long description text.'
		);
		expect(fallback).toBeDefined();
	});

	it('does not render longDescription when sections are present', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		expect(container.querySelector('.detail-content')).not.toBeNull();
		expect(container.textContent).not.toContain('Long description of the finance project');
	});

	it('renders up to 3 other visible projects as small cards under More projects', async () => {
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

		const more = container.querySelector('.detail-more');
		expect(more).not.toBeNull();
		const links = Array.from(more!.querySelectorAll<HTMLAnchorElement>('.detail-more-link'));
		expect(links).toHaveLength(3);
		expect(links.map((a) => a.getAttribute('href'))).toEqual([
			'/projects/project-ecibot',
			'/projects/project-alpha',
			'/projects/project-fourth'
		]);
		expect(links.map((a) => norm(a.querySelector('.detail-more-title')?.textContent))).toEqual([
			'Project ECIBot',
			'Project Alpha',
			'Project Fourth'
		]);
		// Each small card has a circular thumbnail with the sibling's image and alt.
		expect(links[0].querySelector('img')?.getAttribute('src')).toBe('/images/project-ecibot.png');
		expect(links[0].querySelector('img')?.getAttribute('alt')).toBe('Project ECIBot image');
		expect(links[1].querySelector('img')?.getAttribute('alt')).toBe('Project Alpha image');
		// More-projects thumbnails stay lazy (below the fold, unlike strip shots).
		for (const link of links) {
			expect(link.querySelector('img')?.getAttribute('loading')).toBe('lazy');
		}
		expect(links[0].querySelector('.detail-more-meta')?.textContent).toBe(String(YEAR));
		expect(norm(more!.textContent)).not.toContain('Project Secret');
		expect(norm(more!.textContent)).not.toContain(TITLE);
		expect(norm(more!.textContent)).not.toContain('Project Fifth');

		// Small-card contract: 3-column grid of bordered cards, circular 3em thumbs,
		// green bold titles, no shadows/transforms/transitions and no mint wash.
		const moreCss = cssRulesMatching(pageSource, /\.detail-more/).join('\n');
		expect(moreCss.length).toBeGreaterThan(0);
		expect(moreCss).toMatch(/grid-template-columns:\s*repeat\(3/);
		expect(moreCss).toMatch(/border:\s*1px solid var\(--card_border\)/);
		expect(moreCss).toMatch(/border-radius:\s*0?\.75em/);
		expect(moreCss).not.toMatch(/border-bottom/);
		expect(moreCss).toMatch(/width:\s*3em/);
		expect(moreCss).toMatch(/height:\s*3em/);
		expect(moreCss).toMatch(/border-radius:\s*50%/);
		expect(moreCss).toMatch(/object-fit:\s*scale-down/);
		expect(moreCss).toMatch(/var\(--nav_background\)|#006936/i);
		expect(moreCss).not.toMatch(/box-shadow|transform|transition/);
		expect(moreCss).not.toMatch(/#eaf7ef|--secondarycolor/i);

		// Mobile: single-column stacking for the card list.
		const mediaStart = pageSource.indexOf('@media');
		expect(mediaStart).toBeGreaterThanOrEqual(0);
		const mediaSource = pageSource.slice(mediaStart);
		expect(mediaSource).toMatch(/\.detail-more-list\s*\{[^}]*grid-template-columns:\s*1fr/);
	});

	it('styles the More projects thumbnail as a 3em circle with scale-down', () => {
		const thumbRule = cssRule(pageSource, '.detail-more-thumb');
		expect(thumbRule).toMatch(/width:\s*3em/);
		expect(thumbRule).toMatch(/height:\s*3em/);
		expect(thumbRule).toMatch(/border-radius:\s*50%/);
		expect(thumbRule).toMatch(/object-fit:\s*scale-down/);
		expect(thumbRule).not.toMatch(/object-fit:\s*cover/);
	});

	it('omits the More projects section when there are no other visible projects', async () => {
		api.getProjects.mockResolvedValue([
			makeProject({ id: 1, slug: 'project-finance', title: TITLE, visible: true })
		]);
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });
		await waitFor(() => expect(api.getProjects).toHaveBeenCalledTimes(1));

		expect(container.querySelector('.detail-more')).toBeNull();
		expect(screen.queryByRole('heading', { name: 'More projects' })).toBeNull();
	});

	it('renders a friendly not-found state with back link on a 404 ApiError', async () => {
		api.getProject.mockRejectedValue(new api.ApiError(404, 'Project not found'));

		const { container } = render(DetailPage);

		await screen.findByText(
			'This project could not be found. It may have been removed or the link may be incorrect.'
		);
		const state = container.querySelector('.detail-state');
		expect(state).not.toBeNull();
		expect(state?.getAttribute('aria-live')).toBe('polite');
		expect(container.querySelector('.detail-content')).toBeNull();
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
		const state = container.querySelector('.detail-state');
		expect(state).not.toBeNull();
		expect(state?.getAttribute('aria-live')).toBe('polite');
		expect(container.querySelector('.detail-content')).toBeNull();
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

		const paragraph = Array.from(container.querySelectorAll('.detail-paragraph')).find(
			(el) => el.textContent === payload
		);
		expect(paragraph).toBeDefined();
		expect(paragraph?.textContent).toBe(payload);
		expect(paragraph?.children).toHaveLength(0);
		expect(container.querySelector('script')).toBeNull();
		// No inline event handler attributes anywhere (e.g. onerror/onclick injection).
		const elementsWithHandlers = Array.from(container.querySelectorAll('*')).filter(
			(el) => el.hasAttribute('onerror') || el.hasAttribute('onclick')
		);
		expect(elementsWithHandlers).toHaveLength(0);
		// The only <img> elements are the legitimate fixture images: the hero
		// avatar and the gallery strip shots (this fixture overrides sections,
		// so there is no image section block). The injected payload img src="x"
		// must not appear (the lightbox only renders once opened).
		const imgSrcs = Array.from(container.querySelectorAll<HTMLImageElement>('img')).map((img) =>
			img.getAttribute('src')
		);
		const allowedSrcs = [
			'/images/finance-hero.png',
			'/images/finance-gallery-1.png',
			'/images/finance-gallery-2.png',
			'/images/finance-gallery-3.png'
		];
		for (const src of imgSrcs) {
			expect(allowedSrcs).toContain(src);
		}
		expect(new Set(imgSrcs)).toEqual(new Set(allowedSrcs));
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
		expect(screen.getByRole('heading', { name: 'ECIBot Overview' })).toBeTruthy();
		expect(screen.getByText('ECIBot body copy.')).toBeTruthy();
		expect(screen.queryByRole('heading', { name: 'Overview' })).toBeNull();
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
		expect(screen.getByRole('heading', { name: 'ECIBot Overview' })).toBeTruthy();
		expect(screen.queryByRole('heading', { name: 'Overview' })).toBeNull();
	});

	it('resets the lightbox and active image when the route slug changes', async () => {
		api.getProject.mockImplementation((slug: string) =>
			Promise.resolve(slug === 'ecibot' ? makeEcibotProject() : makeProject())
		);

		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const financeItems = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		await fireEvent.click(financeItems[1]);
		expect(norm(container.querySelector('.detail-lightbox-counter')?.textContent)).toBe('2 / 3');
		expect(
			container.querySelector<HTMLImageElement>('.detail-lightbox-image')?.getAttribute('src')
		).toBe('/images/finance-gallery-2.png');

		appState.page!.params.slug = 'ecibot';
		await screen.findByRole('heading', { level: 1, name: ECIBOT_TITLE });

		// The open lightbox is closed and the strip re-renders for the new project.
		expect(container.querySelector('.detail-lightbox')).toBeNull();
		expect(container.querySelectorAll('.detail-gallery-item')).toHaveLength(2);
		expect(
			Array.from(container.querySelectorAll<HTMLImageElement>('.detail-gallery-shot')).map(
				(shot) => shot.getAttribute('src')
			)
		).toEqual(['/images/ecibot-gallery-1.png', '/images/ecibot-gallery-2.png']);

		await fireEvent.click(
			container.querySelector<HTMLButtonElement>('.detail-gallery-item')!
		);
		expect(norm(container.querySelector('.detail-lightbox-counter')?.textContent)).toBe('1 / 2');
		expect(
			container.querySelector<HTMLImageElement>('.detail-lightbox-image')?.getAttribute('src')
		).toBe('/images/ecibot-gallery-1.png');
		expect(
			container.querySelector<HTMLButtonElement>('button[aria-label="Previous image"]')?.disabled
		).toBe(true);
	});

	it('restores focus away from the closed lightbox when the route slug changes', async () => {
		api.getProject.mockImplementation((slug: string) =>
			Promise.resolve(slug === 'ecibot' ? makeEcibotProject() : makeProject())
		);

		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const financeItems = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.detail-gallery-item')
		);
		await fireEvent.click(financeItems[1]);
		await waitFor(() => {
			expect(document.activeElement).toBe(
				container.querySelector('.detail-lightbox-close')
			);
		});

		appState.page!.params.slug = 'ecibot';
		await screen.findByRole('heading', { level: 1, name: ECIBOT_TITLE });

		await waitFor(() => {
			expect(container.querySelector('.detail-lightbox')).toBeNull();
		});
		// The old route article unmounts on slug change, so focus falls to body;
		// what matters is that the dialog is gone and no active element sits inside it.
		expect(document.activeElement?.closest('.detail-lightbox') ?? null).toBeNull();
	});

	it('renders a single Overview heading with no duplicate intro Overview', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const overviewHeadings = Array.from(
			container.querySelectorAll('h1, h2, h3, h4, h5, h6')
		).filter((heading) => norm(heading.textContent) === 'Overview');
		expect(overviewHeadings).toHaveLength(1);
		expect(screen.getByRole('heading', { name: 'Screenshots' })).toBeTruthy();
	});

	it('renders exactly two natural waves: green after the header and dark after the container', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		const main = container.querySelector('main')!;
		const waves = Array.from(main.querySelectorAll<SVGElement>('svg.wave'));
		expect(waves).toHaveLength(2);
		expect(container.querySelectorAll('svg.wave')).toHaveLength(2);

		expect(waves[0].querySelector('path')?.getAttribute('fill')).toBe('url(#sw-gradient-0)');
		expect(waves[1].querySelector('path')?.getAttribute('fill')).toBe('url(#sw-gradient-1)');

		const greenStops = Array.from(waves[0].querySelectorAll('stop')).map((stop) =>
			stop.getAttribute('stop-color')
		);
		expect(greenStops.length).toBeGreaterThan(0);
		for (const stop of greenStops) {
			expect(normalizedColor(stop!)).toBe(normalizedColor('#006936'));
		}
		const darkStops = Array.from(waves[1].querySelectorAll('stop')).map((stop) =>
			stop.getAttribute('stop-color')
		);
		expect(darkStops.length).toBeGreaterThan(0);
		for (const stop of darkStops) {
			expect(normalizedColor(stop!)).toBe(normalizedColor('#1b1f24'));
		}

		const header = main.querySelector('header')!;
		const detailContainer = main.querySelector('.detail-container')!;
		expect(waves[0].parentElement).toBe(main);
		expect(waves[1].parentElement).toBe(main);
		expect(
			Boolean(header.compareDocumentPosition(waves[0]) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(waves[0].compareDocumentPosition(detailContainer) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(
				detailContainer.compareDocumentPosition(waves[1]) & Node.DOCUMENT_POSITION_FOLLOWING
			)
		).toBe(true);
		expect(main.lastElementChild).toBe(waves[1]);

		expect(pageSource).toMatch(
			/<\/header>\s*<Wave variant="green" \/>\s*<div class="detail-container">/
		);
		expect(pageSource).toMatch(/<\/div>\s*<Wave variant="dark" \/>\s*<\/main>/);

		const footer = container.querySelector('footer');
		expect(footer).not.toBeNull();
		expect(Boolean(main.compareDocumentPosition(footer!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
			true
		);
	});

	it('CSS contract: global stylesheet header and V9 hero/detail tokens', async () => {
		// jsdom does not apply the global stylesheet or scoped Svelte CSS to the
		// rendered tree reliably, so this pins the stylesheet/page source contract.
		expect(stylesheetSource).toMatch(/--nav_background:\s*#006936/i);
		expect(stylesheetSource).toMatch(/--card_border:\s*#/i);

		const headerRule = topLevelRule(stylesheetSource, 'header');
		expect(headerRule, 'missing global header rule').not.toBeNull();
		expect(headerRule!).toMatch(/background:\s*var\(--nav_background\)/);
		expect(headerRule!).toMatch(/padding:\s*5em 0 0\s*;/);

		const headerH1Rule = topLevelRule(stylesheetSource, 'header h1');
		expect(headerH1Rule, 'missing global header h1 rule').not.toBeNull();
		expect(headerH1Rule!).toMatch(/font-size:\s*2\.5em/);
		expect(headerH1Rule!).toMatch(/color:\s*white/);

		const heroRule = cssRule(pageSource, '.hero');
		expect(heroRule).toMatch(/width:\s*min\(100%,\s*1200px\)/);
		expect(heroRule).toMatch(/justify-content:\s*space-between/);

		const heroLineRule = cssRule(pageSource, 'header .hero-line');
		expect(heroLineRule).toMatch(/color:\s*var\(--text-color\)/);

		// White detail surface and neutral ink token.
		expect(pageSource).toMatch(/--detail-text:\s*#1b1f24/i);
		expect(pageSource).toMatch(/--paper:\s*#fdfdfd/i);

		const headingRule = cssRule(pageSource, '.detail-heading');
		expect(headingRule).toMatch(/font-size:\s*2em/);
		expect(headingRule).toMatch(/color:\s*(?:var\(--nav_background\)|#006936)/i);
		expect(headingRule).not.toMatch(/border-bottom/);
		expect(headingRule).not.toMatch(/var\(--card_border\)/);

		// Heading "hr" underline removal pinned on the affected rules themselves:
		// the removed hr lines cannot return on headings, the links list, link rows
		// or more-projects rules (note: `/\.detail-more/` substring-matches
		// `.detail-more-link`, `-list`, `-item` and `-thumb` too), while a legitimate
		// border-bottom elsewhere stays allowed. Top/bottom longhands AND the
		// `border:` shorthand are banned; exotic longhands/`border-image` are out of
		// scope. The deliberate `.detail-more-link` card border (`border: 1px solid
		// var(--card_border)`, pinned in the More projects test) is the one exemption.
		// (The token itself remains for flat card/image borders.)
		const detailRuleFamilies = [
			/\.detail-heading/,
			/\.detail-links/,
			/\.detail-link-row/,
			/\.detail-more/
		];
		for (const selectorPattern of detailRuleFamilies) {
			const bodies = cssRulesMatching(pageSource, selectorPattern);
			expect(bodies.length).toBeGreaterThan(0);
			for (const body of bodies) {
				expect(body).not.toMatch(/border-bottom|border-top/);
			}
		}
		for (const selectorPattern of [
			/\.detail-heading/,
			/\.detail-links/,
			/\.detail-link-row/,
			/\.detail-more(?!-link)/
		]) {
			const bodies = cssRulesMatching(pageSource, selectorPattern);
			expect(bodies.length).toBeGreaterThan(0);
			for (const body of bodies) {
				expect(body).not.toMatch(/\bborder\s*:/);
			}
		}
		const headingRules = cssRulesMatching(pageSource, /\.detail-heading/).join('\n');
		expect(headingRules.length).toBeGreaterThan(0);
		expect(headingRules).not.toMatch(/border-bottom|var\(--card_border\)/);

		const paragraphRule = cssRule(pageSource, '.detail-paragraph');
		expect(paragraphRule).toMatch(/color:\s*(?:var\(--detail-text\)|#1b1f24)/i);
		expect(paragraphRule).toMatch(/font-size:\s*1\.15em/);
		expect(paragraphRule).toMatch(/line-height:\s*1\.7/);

		// Flat facts rows, no old badge pills.
		expect(pageSource).toContain('.detail-facts');
		expect(pageSource).not.toContain('detail-badge');

		// Mobile stacking media query.
		expect(pageSource).toMatch(/@media[^{]*max-width:\s*885px/);
	});

	it('removes legacy V9 detail artifacts from the page source', async () => {
		const { container } = render(DetailPage);
		await screen.findByRole('heading', { level: 1, name: TITLE });

		for (const legacy of [
			'#eaf7ef',
			'#f4f9f6',
			'--secondarycolor',
			'detail-badge',
			'border-radius:999px',
			'box-shadow',
			'.detail-card',
			'#header-projects',
			'{@html}',
			'detail-card'
		]) {
			expect(pageSource, `page source still contains ${legacy}`).not.toContain(legacy);
		}

		expect(pageSource).not.toMatch(/border-radius:\s*999px/);
		expect(pageSource).not.toMatch(/box-shadow/);
		expect(pageSource).not.toContain('class="center"');
		expect(container.querySelector('.detail-badge, .detail-card')).toBeNull();
	});
});
