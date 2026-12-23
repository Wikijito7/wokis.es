import { cleanup, render, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Language, Project } from '#lib/types';
import pageSource from '../+page.svelte?raw';
import AboutPage from '../+page.svelte';

const api = vi.hoisted(() => ({
	getLanguages: vi.fn(),
	getProjects: vi.fn()
}));

vi.mock('#lib/api', () => api);

const LANGUAGES: Language[] = [
	{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
	{ label: 'TypeScript', className: 'typescript', color: '#3178c6' },
	{ label: 'Java', className: 'java', color: '#b07219' },
	{ label: 'Python', className: 'python', color: '#306998' },
	{ label: 'JavaScript', className: 'javascript', color: '#f1e05a' },
	{ label: 'SASS', className: 'sass', color: '#c6538c' }
];

const DESCRIPTION_SENTINEL = 'UNIQUE_PROJECT_DESCRIPTION_SENTINEL';
const LONG_DESCRIPTION_SENTINEL = 'UNIQUE_PROJECT_LONG_DESCRIPTION_SENTINEL';

function language(className: string): Language {
	const found = LANGUAGES.find((entry) => entry.className === className);
	if (!found) throw new Error(`Unknown fixture language: ${className}`);
	return { ...found };
}

function makeProject(overrides: Partial<Project> & Pick<Project, 'id' | 'slug' | 'title'>): Project {
	return {
		featuredTitle: null,
		description: [{ type: 'text', text: `${DESCRIPTION_SENTINEL}_${overrides.id}` }],
		longDescription: [{ type: 'text', text: `${LONG_DESCRIPTION_SENTINEL}_${overrides.id}` }],
		image: `/img/projects/${overrides.slug}.webp`,
		imageAlt: `${overrides.title} screenshot`,
		gallery: [],
		sections: [],
		year: null,
		languages: [],
		tags: [],
		links: [],
		visible: true,
		featured: false,
		sortOrder: overrides.id,
		...overrides
	};
}

const PROJECTS: Project[] = [
	makeProject({
		id: 1,
		slug: 'ecibot',
		title: 'ECIBot',
		year: 2023,
		languages: [language('kotlin')],
		tags: ['Discord', 'Ktor']
	}),
	makeProject({
		id: 2,
		slug: 'keepit',
		title: 'Keepit',
		year: 2021,
		languages: [language('kotlin')],
		tags: ['Android', 'Kotlin']
	}),
	makeProject({
		id: 3,
		slug: 'spanish-card-game',
		title: 'Spanish Card Game',
		year: 2020,
		languages: [language('java')],
		tags: []
	}),
	makeProject({
		id: 4,
		slug: 'side-quest',
		title: 'Side Quest',
		year: null,
		languages: [language('python')],
		tags: ['Experimental']
	}),
	makeProject({
		id: 5,
		slug: 'undated-zero',
		title: 'Undated Zero',
		year: 0,
		languages: [],
		tags: []
	})
];

// Sorted: year desc, then title asc (null/0 share year 0).
const EXPECTED_ORDER = [
	{ slug: 'ecibot', title: 'ECIBot', year: '2023', tech: 'Kotlin, Discord, Ktor' },
	{ slug: 'keepit', title: 'Keepit', year: '2021', tech: 'Kotlin, Android' },
	{ slug: 'spanish-card-game', title: 'Spanish Card Game', year: '2020', tech: 'Java' },
	{ slug: 'side-quest', title: 'Side Quest', year: null, tech: 'Python, Experimental' },
	{ slug: 'undated-zero', title: 'Undated Zero', year: null, tech: null }
];

function norm(text: string | null | undefined): string {
	return (text ?? '').replace(/\s+/g, ' ').trim();
}

function anchors(root: ParentNode): HTMLAnchorElement[] {
	return Array.from(root.querySelectorAll<HTMLAnchorElement>('a'));
}

function normalizedColor(value: string): string {
	const probe = document.createElement('span');
	probe.style.backgroundColor = value;
	return probe.style.backgroundColor;
}

// Desktop top padding is 9em and mobile is 8em; both must clear the ~54px fixed nav.
const MIN_NAV_CLEARANCE_EM = 8;

function leadingEmValue(value: string): number | null {
	const first = value.trim().split(/\s+/)[0] ?? '';
	const match = first.match(/^([0-9]*\.?[0-9]+)(em|rem)$/i);
	if (!match) return null;
	const parsed = Number.parseFloat(match[1]);
	return Number.isFinite(parsed) ? parsed : null;
}

function topPaddingEmFromRule(body: string): number | null {
	const explicit = body.match(/padding-top\s*:\s*([^;]+);/i);
	if (explicit) return leadingEmValue(explicit[1]);
	const shorthand = body.match(/\bpadding\s*:\s*([^;]+);/i);
	if (shorthand) return leadingEmValue(shorthand[1]);
	return null;
}

function cssBlockBody(source: string, openBraceIndex: number): string {
	let depth = 0;
	for (let i = openBraceIndex; i < source.length; i++) {
		if (source[i] === '{') depth++;
		else if (source[i] === '}') {
			depth--;
			if (depth === 0) return source.slice(openBraceIndex + 1, i);
		}
	}
	throw new Error('Unbalanced CSS braces');
}

function mediaBlockBody(source: string, query: RegExp): string {
	const match = query.exec(source);
	expect(match, `missing media query ${query}`).not.toBeNull();
	const open = source.indexOf('{', match!.index);
	return cssBlockBody(source, open);
}

async function renderLoaded() {
	const result = render(AboutPage);
	await waitFor(() => {
		expect(result.container.querySelectorAll('ol.about-timeline > li.timeline-item')).toHaveLength(
			PROJECTS.length
		);
	});
	return result;
}

beforeEach(() => {
	vi.clearAllMocks();
	api.getLanguages.mockResolvedValue(LANGUAGES);
	api.getProjects.mockResolvedValue(PROJECTS);
});

afterEach(() => {
	cleanup();
	document.head.querySelectorAll('meta[name="description"]').forEach((el) => el.remove());
	document.title = '';
});

describe('About page', () => {
	it('renders a fresh <svelte:head> title and meta description', async () => {
		render(AboutPage);

		await waitFor(() => {
			expect(document.title).toBe('About me | Wokis');
		});

		const meta = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
		expect(meta).not.toBeNull();
		const description = norm(meta?.content);
		expect(description.length).toBeGreaterThan(0);
		expect(description).toContain('Wokis');
		expect(description).toContain('Cristian');
		// Not a copy of the home page meta.
		expect(description).not.toMatch(/get in touch|featured projects/i);
		expect(description).not.toMatch(/lorem|ipsum/i);
	});

	it('renders the Nav before main, with a main and an .about-container and a single h1', async () => {
		const { container } = await renderLoaded();

		const nav = container.querySelector('nav');
		const main = container.querySelector('main');
		expect(nav).not.toBeNull();
		expect(main).not.toBeNull();

		const navHrefs = anchors(nav!).map((a) => a.getAttribute('href'));
		expect(navHrefs).toContain('/');
		expect(navHrefs).toContain('/about');
		expect(navHrefs).toContain('/projects');
		expect(Boolean(nav!.compareDocumentPosition(main!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
			true
		);

		const aboutContainer = main!.querySelector('.about-container');
		expect(aboutContainer).not.toBeNull();

		const headings = container.querySelectorAll('h1');
		expect(headings).toHaveLength(1);
		expect(norm(headings[0].textContent)).toBe('About me');
		expect(headings[0].classList.contains('about-title')).toBe(true);
	});

	it('renders exactly two waves, a subtle green one in .about-wave-top and the dark one, inside main and no hero/header markup', async () => {
		const { container } = await renderLoaded();

		const main = container.querySelector('main')!;
		const waves = Array.from(main.querySelectorAll<SVGElement>('svg.wave'));
		expect(waves).toHaveLength(2);
		expect(container.querySelectorAll('svg.wave')).toHaveLength(2);

		const greenWaves = waves.filter(
			(wave) => wave.querySelector('path')?.getAttribute('fill') === 'url(#sw-gradient-0)'
		);
		const darkWaves = waves.filter(
			(wave) => wave.querySelector('path')?.getAttribute('fill') === 'url(#sw-gradient-1)'
		);
		expect(greenWaves).toHaveLength(1);
		expect(darkWaves).toHaveLength(1);

		const waveTop = main.querySelector('.about-wave-top');
		expect(waveTop).not.toBeNull();
		expect(main.firstElementChild?.classList.contains('about-wave-top')).toBe(true);
		expect(waveTop!.querySelector('svg.wave')).toBe(greenWaves[0]);
		expect(waveTop!.querySelector('header')).toBeNull();

		const aboutContainer = container.querySelector('.about-container')!;
		expect(
			Boolean(waveTop!.compareDocumentPosition(aboutContainer) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(aboutContainer.compareDocumentPosition(darkWaves[0]) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);

		// The green swoosh is not a hero: still no header/hero markup anywhere.
		expect(container.querySelector('header')).toBeNull();
		expect(container.querySelector('#header-projects')).toBeNull();
		expect(container.querySelector('h1.center')).toBeNull();

		expect(pageSource).toMatch(
			/<div class="about-wave-top">[\s\S]*?<Wave variant="green" \/>[\s\S]*?<\/div>/
		);
		expect(pageSource).toMatch(/<Wave variant="dark" \/>/);
		expect(pageSource).not.toMatch(/<header\b/);
		expect(pageSource).not.toContain('#header-projects');
	});

	it('renders the Footer with exactly three column divs', async () => {
		const { container } = await renderLoaded();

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

	it('renders one fresh intro with the avatar and none of the home page phrases', async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		expect(sections.length).toBeGreaterThanOrEqual(3);
		const introSection = sections[0];

		expect(norm(introSection.querySelector('h1.about-title')?.textContent)).toBe('About me');

		const avatar = introSection.querySelector<HTMLImageElement>('.about-intro img.about-avatar');
		expect(avatar).not.toBeNull();
		expect(avatar?.getAttribute('src')).toBe('/img/me.jpg');
		expect(norm(avatar?.getAttribute('alt')).length).toBeGreaterThan(0);

		const introParagraphs = introSection.querySelectorAll('.about-intro p');
		expect(introParagraphs).toHaveLength(2);
		for (const paragraph of Array.from(introParagraphs)) {
			expect(norm(paragraph.textContent).length).toBeGreaterThan(0);
		}
		const introText = norm(introSection.querySelector('.about-intro')?.textContent);
		expect(introText.length).toBeGreaterThan(0);
		expect(introText).toContain('Kotlin');
		expect(introText).not.toMatch(/lorem|ipsum/i);

		// No contact links in the intro column.
		expect(introSection.querySelectorAll('a')).toHaveLength(0);

		// Home page prose must not be copied over.
		const aboutText = norm(container.querySelector('.about-container')?.textContent);
		expect(aboutText).not.toContain("I'm Wokis! My real name is Cristian");
		expect(aboutText).not.toContain('I love cats and Space');
		expect(aboutText).not.toContain('You can check my work down below!');
		expect(aboutText.toLowerCase()).not.toContain('contact me by');
	});

	it('renders two primary language dots from getLanguages with inline colors plus a flat earlier-work line', async () => {
		const { container } = await renderLoaded();

		const rows = await waitFor(() => {
			const found = Array.from(
				container.querySelectorAll<HTMLElement>('.about-langs .row-langs')
			);
			expect(found).toHaveLength(2);
			return found;
		});

		expect(api.getLanguages).toHaveBeenCalledTimes(1);

		const expectedPrimary = [
			{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
			{ label: 'TypeScript', className: 'typescript', color: '#3178c6' }
		];
		expect(rows).toHaveLength(2);
		for (let i = 0; i < expectedPrimary.length; i++) {
			const expected = expectedPrimary[i];
			const row = rows[i];
			const circle = row.querySelector<HTMLElement>('.circle');
			expect(circle).not.toBeNull();
			expect(circle!.classList.contains(expected.className)).toBe(true);
			expect(circle!.style.backgroundColor).toBe(normalizedColor(expected.color));
			expect(norm(row.querySelector('p')?.textContent)).toBe(expected.label);
		}

		// SASS stays in the registry (for project cards) but never renders as an About dot.
		const langsText = norm(container.querySelector('.about-langs')?.textContent);
		expect(langsText).not.toMatch(/sass/i);
		expect(container.querySelector('.about-langs .sass')).toBeNull();
		// Source may mention the lowercase 'sass' className only to skip it in timeline hints.
		expect(pageSource).not.toMatch(/['"]SASS['"]/);

		const earlier = container.querySelector<HTMLElement>('.about-earlier');
		expect(earlier).not.toBeNull();
		expect(earlier!.tagName).toBe('P');
		expect(norm(earlier?.textContent)).toBe('Java, Python, JavaScript');
		// Earlier work is a plain line: no dots, pills, boxes or links.
		expect(earlier!.querySelectorAll('*')).toHaveLength(0);
	});

	it('renders a plain tools line without featured chips', async () => {
		const { container } = await renderLoaded();

		const tools = container.querySelector<HTMLElement>('.about-tools');
		expect(tools).not.toBeNull();
		expect(tools!.tagName).toBe('P');
		expect(norm(tools?.textContent)).toBe('Ktor, Koin, Jetpack Compose, OpenCode plugins');

		// No featured chip markup in the DOM...
		expect(container.querySelectorAll('.about-chips')).toHaveLength(0);
		expect(container.querySelectorAll('.about-chip')).toHaveLength(0);
		// ...or in the source/CSS.
		expect(pageSource).not.toContain('about-chips');
		expect(pageSource).not.toContain('about-chip');

		// Removed entries stay out of the tools line.
		const toolsText = norm(tools?.textContent);
		expect(toolsText).not.toContain('Arduino');
		expect(toolsText).not.toContain('ESP32');
		expect(toolsText).not.toContain('SvelteKit');
		expect(toolsText).not.toContain('·');

		expect(container.querySelectorAll('.about-tech > li.about-tech-row')).toHaveLength(4);
	});

	it('renders a dynamic timeline matching the projects fixture, sorted by year desc then title', async () => {
		const { container } = await renderLoaded();

		expect(api.getProjects).toHaveBeenCalledTimes(1);

		const items = Array.from(
			container.querySelectorAll<HTMLElement>('ol.about-timeline > li.timeline-item')
		);
		expect(items).toHaveLength(PROJECTS.length);

		for (let i = 0; i < EXPECTED_ORDER.length; i++) {
			const expected = EXPECTED_ORDER[i];
			const item = items[i];

			const link = item.querySelector<HTMLAnchorElement>('.timeline-title a');
			expect(link).not.toBeNull();
			expect(link?.getAttribute('href')).toBe(`/projects/${expected.slug}`);
			expect(norm(link?.textContent)).toBe(expected.title);

			const year = item.querySelector<HTMLElement>('.timeline-year');
			if (expected.year === null) {
				expect(year).toBeNull();
			} else {
				expect(year).not.toBeNull();
				expect(norm(year?.textContent)).toBe(expected.year);
			}

			const tech = item.querySelector<HTMLElement>('.timeline-tech');
			if (expected.tech === null) {
				expect(tech).toBeNull();
			} else {
				expect(tech).not.toBeNull();
				expect(norm(tech?.textContent)).toBe(expected.tech);
			}
		}

		const allAnchors = anchors(container);
		expect(allAnchors.filter((a) => a.getAttribute('href') === '#')).toHaveLength(0);
		expect(
			allAnchors.filter((a) =>
				(a.getAttribute('href') ?? '').trim().toLowerCase().startsWith('javascript:')
			)
		).toHaveLength(0);
	});

	it('omits project summaries/descriptions from the timeline and shows the loading state before data', async () => {
		let resolveProjects: (value: Project[]) => void = () => {};
		api.getProjects.mockImplementation(
			() => new Promise<Project[]>((resolve) => (resolveProjects = resolve))
		);

		const { container } = render(AboutPage);

		// Pending promise: loading status is shown.
		expect(norm(container.querySelector('.about-status')?.textContent)).toBe('Loading projects…');

		resolveProjects(PROJECTS);

		await waitFor(() => {
			expect(container.querySelectorAll('ol.about-timeline > li.timeline-item')).toHaveLength(
				PROJECTS.length
			);
		});

		const mainText = norm(container.querySelector('main')?.textContent);
		expect(mainText).not.toContain(DESCRIPTION_SENTINEL);
		expect(mainText).not.toContain(LONG_DESCRIPTION_SENTINEL);
		expect(container.querySelectorAll('.timeline-summary, .timeline-desc, .timeline-description')).toHaveLength(
			0
		);
	});

	it('renders the empty state when there are no projects', async () => {
		api.getProjects.mockResolvedValue([]);
		const { container } = render(AboutPage);

		await waitFor(() => {
			expect(norm(container.querySelector('.about-status')?.textContent)).toBe(
				'No projects to show yet.'
			);
		});
		expect(container.querySelector('ol.about-timeline')).toBeNull();
	});

	it('has no socials/contact section and zero Twitter mentions inside .about-container', async () => {
		const { container } = await renderLoaded();

		const aboutContainer = container.querySelector('.about-container')!;
		expect(aboutContainer).not.toBeNull();

		// No "recent work" requirement here; just no contact/socials headings.
		for (const heading of Array.from(aboutContainer.querySelectorAll('[role="heading"], h1, h2, h3, h4'))) {
			expect(norm(heading.textContent)).not.toMatch(/get in touch|contact|socials|social links/i);
		}

		expect(aboutContainer.querySelector('.about-socials, .about-social, .about-contact')).toBeNull();
		expect(aboutContainer.textContent?.toLowerCase() ?? '').not.toContain('twitter');
		expect(
			anchors(aboutContainer).some((a) => /twitter/i.test(a.getAttribute('href') ?? ''))
		).toBe(false);
		expect(aboutContainer.querySelector('.fa-twitter')).toBeNull();

		// No contact links belong to the about content sections.
		const contentAnchors = anchors(aboutContainer);
		expect(contentAnchors.some((a) => (a.getAttribute('href') ?? '').startsWith('mailto:'))).toBe(
			false
		);
		expect(pageSource.toLowerCase()).not.toContain('twitter');
	});

	it('uses a flat layout: no project cards and no boxed timeline rows', async () => {
		const { container } = await renderLoaded();

		expect(
			container.querySelectorAll(
				'.about-card, .about-container .col, .about-container .project, .about-container .project-card, .about-container .card'
			)
		).toHaveLength(0);

		const items = Array.from(container.querySelectorAll<HTMLElement>('.timeline-item'));
		expect(items).toHaveLength(PROJECTS.length);
		for (const item of items) {
			expect(item.getAttribute('style')).toBeNull();
			const computed = getComputedStyle(item);
			expect(computed.boxShadow).toMatch(/^(?:(?:.*\s)?none)?$/i);
			expect(computed.backgroundColor).toMatch(/^(?:transparent|rgba\(0, 0, 0, 0\)|)$/i);
			for (const side of [
				'borderTopWidth',
				'borderRightWidth',
				'borderBottomWidth',
				'borderLeftWidth'
			] as const) {
				expect(computed[side]).toMatch(/^(?:0px|)$/);
			}
		}

		expect(pageSource).not.toMatch(/\.about-card/);
		expect(pageSource).not.toMatch(/\.col\.project/);
		expect(pageSource).not.toMatch(/box-shadow/);

		const timelineItemRule = pageSource.match(/\.timeline-item\s*\{([^}]*)\}/);
		expect(timelineItemRule).not.toBeNull();
		expect(timelineItemRule![1]).not.toMatch(/box-shadow|background|border|transform/);
	});

	it('fixes section spacing, chip styling and timeline/editorial CSS in source', async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		expect(sections.length).toBeGreaterThanOrEqual(3);
		for (const section of sections) {
			// Scoped CSS may not be applied by jsdom; tolerate '' while checking real browsers.
			expect(['', '0px']).toContain(getComputedStyle(section).margin);
		}

		const sectionRule = pageSource.match(/\.about-section\s*\{([^}]*)\}/);
		expect(sectionRule).not.toBeNull();
		expect(sectionRule![1]).toMatch(/margin:\s*0/);

		const toolsRule = pageSource.match(/\.about-tools\s*\{([^}]*)\}/);
		expect(toolsRule).not.toBeNull();
		expect(toolsRule![1]).not.toMatch(/background|border|box-shadow/);
		expect(pageSource).not.toContain('about-chips');
		expect(pageSource).not.toContain('about-chip');

		const timelineRule = pageSource.match(/\.about-timeline\s*\{([^}]*)\}/);
		expect(timelineRule).not.toBeNull();
		expect(timelineRule![1]).toMatch(/border-left:/);

		expect(pageSource).toMatch(/@media[^{]*max-width:\s*885px/);
		expect(pageSource).not.toContain('--secondarycolor');
	});

	it('keeps rendered content literal with no scripts, handlers, {@html} or placeholder hrefs', async () => {
		const { container } = await renderLoaded();

		expect(container.querySelectorAll('script')).toHaveLength(0);

		for (const element of Array.from(container.querySelectorAll('*'))) {
			for (const attr of Array.from(element.attributes)) {
				expect(attr.name.toLowerCase().startsWith('on')).toBe(false);
			}
		}

		const main = container.querySelector('main');
		expect(main?.innerHTML ?? '').not.toContain('<script');
		expect(main?.innerHTML ?? '').not.toContain('onerror');

		expect(pageSource).not.toContain('{@html');
		expect(pageSource).not.toMatch(/href\s*=\s*["']#["']/);
		expect(pageSource).toContain('<svelte:head>');
	});

	it('adds the public identity facts to two intro paragraphs without greeting duplication', async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		const introSection = sections[0];
		const introText = norm(introSection.querySelector('.about-intro')?.textContent);

		expect(introText).toMatch(/Puerto Real/);
		expect(introText).toMatch(/Cádiz|Cadiz/);
		expect(introText).toMatch(/Spanish/i);
		expect(introText).toMatch(/English/i);

		// Two intro paragraphs, one greeting, and no copied home-page opener.
		const introParagraphs = introSection.querySelectorAll('.about-intro p');
		expect(introParagraphs).toHaveLength(2);
		for (const paragraph of Array.from(introParagraphs)) {
			expect(norm(paragraph.textContent).length).toBeGreaterThan(0);
		}
		expect(introText).not.toMatch(/\b(hi|hey|hello)\b/i);
		expect(introText).not.toContain("I'm Wokis");
		expect(introText).not.toContain('I love cats and Space');
		expect(introText).not.toContain('You can check my work down below!');
		expect(introSection.querySelectorAll('a')).toHaveLength(0);
	});

	it("rewrites the intro with the Senior's real voice and no CV or metric leakage", async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		const introSection = sections[0];
		const introParagraphs = Array.from(introSection.querySelectorAll('.about-intro p'));
		expect(introParagraphs).toHaveLength(2);
		for (const paragraph of introParagraphs) {
			expect(norm(paragraph.textContent).length).toBeGreaterThan(0);
		}

		const introText = norm(introParagraphs.map((paragraph) => paragraph.textContent).join(' '));
		expect(introText.length).toBeGreaterThan(0);

		// Real-voice themes: learning/investigating, challenges, performance,
		// architecture, accessibility, and years of self-taught experience.
		expect(introText).toMatch(/learning|investigat|curiosity|digging into new tech/i);
		expect(introText).toMatch(/technical challenges/i);
		expect(introText).toMatch(/performance/i);
		expect(introText).toMatch(/architecture/i);
		expect(introText).toMatch(/accessibility/i);
		expect(introText).toMatch(/self-taught|decade/i);
		expect(introText).toMatch(/Android/);
		expect(introText).toMatch(/good practices/i);
		expect(introText).toMatch(/tinkering/i);

		// Light personal note without home-page phrasing.
		expect(introText).toMatch(/\bcat\b|science fiction|space news|homelab/i);

		// Public identity facts stay in the single paragraph.
		expect(introText).toContain('Puerto Real');
		expect(introText).toMatch(/Cádiz/);
		expect(introText).toMatch(/Spanish/i);
		expect(introText).toMatch(/English/i);

		// Still plain prose: no links, no greeting, no home identity opener.
		for (const paragraph of introParagraphs) {
			expect(paragraph.querySelectorAll('a')).toHaveLength(0);
		}
		expect(introSection.querySelectorAll('.about-intro a')).toHaveLength(0);
		expect(introText).not.toMatch(/\b(hi|hey|hello)\b/i);
		expect(introText).not.toContain("I'm Wokis");
		expect(introText).not.toContain('I love cats and Space');

		// No em/en-dashes in the intro.
		expect(introText).not.toMatch(/[—–]/);

		// No metrics, percentages or numeric experience claims in the intro.
		expect(introText).not.toMatch(/%/);
		expect(introText).not.toMatch(/\d/);

		// No job titles or role timeline inside the intro paragraph.
		expect(introText).not.toMatch(/\b(?:tech lead|lead|developer|engineer)\b/i);

		// No employer/client names anywhere in the page source.
		for (const employer of [
			/\bZara\b/i,
			/\bInditex\b/i,
			/El Corte Inglés/i,
			/\bNapptilus\b/i,
			/\bALTEN\b/i
		]) {
			expect(pageSource).not.toMatch(employer);
			expect(introText).not.toMatch(employer);
		}

		// No education/school leakage anywhere in the page source.
		for (const education of [
			/\bIES\b/,
			/Rafael Alberti/i,
			/\beducation\b/i,
			/\bschool\b/i,
			/\buniversity\b/i,
			/\bdegree\b/i,
			/\bstudent\b/i
		]) {
			expect(pageSource).not.toMatch(education);
			expect(introText).not.toMatch(education);
		}

		// No numeric experience claims or years in the page source.
		expect(pageSource).not.toMatch(/\b\d+\+?\s*(?:years?|yrs?|años?|decade)\b/i);
		expect(pageSource).not.toMatch(/\b(?:19|20)\d{2}\b/);

		// No home-page phrases anywhere in the page source.
		for (const homePhrase of [
			'Hi, I\'m Wokis!',
			'You can check my work down below!',
			"I'm Wokis! My real name is Cristian",
			'I love cats and Space'
		]) {
			expect(pageSource).not.toContain(homePhrase);
		}
	});

	it('CSS contract: neutral body text with green headings and accents', () => {
		// jsdom cannot resolve scoped Svelte CSS custom properties across selectors
		// reliably, so this pins the source-level colour token contract instead.
		const rule = (selector: string): string => {
			const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			const match = pageSource.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
			expect(match, `missing CSS rule for ${selector}`).not.toBeNull();
			return match![1];
		};

		expect(pageSource).toContain('--about-text: #1b1f24');

		for (const selector of [
			'.about-bio p',
			'.about-lead',
			'.about-status',
			'.about-tools',
			'.timeline-year',
			'.timeline-tech'
		]) {
			expect(rule(selector), `${selector} should use neutral --about-text`).toContain(
				'color: var(--about-text)'
			);
		}

		for (const selector of ['.about-title', '.about-heading', '.timeline-title a']) {
			expect(rule(selector), `${selector} should use green var(--nav_background)`).toContain(
				'color: var(--nav_background)'
			);
		}

		expect(pageSource).not.toContain('--secondarycolor');
	});

	it('final composition has three sections, no now-section markup and no em-dashes', async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		expect(sections).toHaveLength(3);
		expect(sections.map((section) => norm(section.querySelector('.about-heading')?.textContent)))
			.toEqual(['', 'Skills & tech', 'Projects & experience']);

		expect(pageSource).not.toContain('.about-now');
		expect(pageSource).not.toContain('about-now');
		expect(pageSource).not.toContain("What I'm up to");
		expect(container.querySelectorAll('.about-now, .about-now-item, .about-now-card')).toHaveLength(0);

		expect(pageSource).not.toContain('—');
		expect(pageSource).not.toContain('–');
		expect(pageSource).not.toContain('·');
		expect(pageSource.toLowerCase()).not.toContain('twitter');
	});

	it('adds a subtle green wave swoosh and a light band without cards', async () => {
		const { container } = await renderLoaded();

		const waveTop = container.querySelector<HTMLElement>('main > .about-wave-top');
		expect(waveTop).not.toBeNull();
		expect(waveTop!.querySelector('svg.wave')).not.toBeNull();
		expect(waveTop!.querySelector('header')).toBeNull();
		expect(waveTop!.querySelector('svg.wave')?.closest('header')).toBeNull();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		expect(sections).toHaveLength(3);

		const banded = sections.filter((section) => section.classList.contains('about-band'));
		expect(banded).toHaveLength(1);
		expect(banded[0]).toBe(sections[1]);
		expect(norm(banded[0].querySelector('.about-heading')?.textContent)).toBe('Skills & tech');
		for (const section of sections) {
			if (section !== banded[0]) {
				expect(section.classList.contains('about-band')).toBe(false);
			}
		}

		const bandRules = Array.from(pageSource.matchAll(/\.about-band\s*\{([^}]*)\}/g)).map(
			(match) => match[1]
		);
		expect(bandRules.length).toBeGreaterThanOrEqual(1);
		expect(bandRules.some((body) => /background\s*:\s*#eaf7ef/i.test(body))).toBe(true);
		for (const body of bandRules) {
			expect(body).not.toMatch(/box-shadow/);
			expect(body).not.toMatch(/border-radius/);
			expect(body).not.toMatch(/\bborder\s*:/);
		}

		expect(banded[0].querySelectorAll('.about-card, .card, .about-tech-card')).toHaveLength(0);
		expect(pageSource).toMatch(/width:\s*min\(100%,\s*1120px\)/);
	});

	it('renders a compact at-a-glance facts row with public facts and no links or volatile counts', async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		const firstSection = sections[0];

		expect(container.querySelectorAll('.about-glance')).toHaveLength(1);
		const glance = firstSection.querySelector<HTMLElement>('.about-glance');
		expect(glance).not.toBeNull();
		expect(glance!.tagName).toBe('P');

		const intro = firstSection.querySelector('.about-intro');
		expect(intro).not.toBeNull();
		expect(
			Boolean(intro!.compareDocumentPosition(glance!) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);

		const glanceText = norm(glance!.textContent);
		expect(glanceText.length).toBeGreaterThan(0);
		expect(glanceText).toContain('Android Tech Lead');
		expect(glanceText).toContain('Andalucía');
		expect(glanceText).toBe('Android Tech Lead, Andalucía');
		expect(glanceText).not.toContain('GitHub');
		expect(glanceText).not.toContain('Wikijito7');
		expect(glanceText).not.toContain('·');

		// Role label is updated: the old "Android developer" label is gone.
		expect(glanceText).not.toMatch(/Android developer/i);
		expect(glanceText).not.toMatch(/developer/i);

		// No education/school facts at all, in the row or anywhere in the page source.
		for (const pattern of [
			/IES\s+Rafael\s+Alberti/i,
			/Rafael Alberti/i,
			/\bIES\b/,
			/\beducation\b/i,
			/\bstudies\b/i,
			/\bschool\b/i,
			/\buniversity\b/i,
			/\bdegree\b/i,
			/\bstudent\b/i
		]) {
			expect(glanceText).not.toMatch(pattern);
			expect(pageSource).not.toMatch(pattern);
		}
		expect(pageSource).not.toMatch(/Android developer/i);

		// Plain text only: no links, cards or boxed wrappers.
		expect(glance!.querySelectorAll('a')).toHaveLength(0);
		expect(firstSection.querySelectorAll('.about-glance a')).toHaveLength(0);
		expect(container.querySelectorAll('.about-glance .card, .about-glance-card')).toHaveLength(0);

		// No volatile counts, no dates/employer/role-timeline noise, no em/en-dashes.
		expect(glanceText).not.toMatch(/\b(37|752)\b/);
		expect(glanceText).not.toMatch(/repos|contributions|stars|followers/i);
		expect(glanceText).not.toMatch(/\b(?:19|20)\d{2}\b/);
		expect(glanceText).not.toMatch(/[—–]/);

		// The intro keeps its own facts in exactly two paragraphs.
		const introText = norm(firstSection.querySelector('.about-intro')?.textContent);
		expect(introText).toMatch(/Puerto Real/);
		expect(introText).toMatch(/Cádiz/);
		expect(introText).toMatch(/Spanish/i);
		expect(introText).toMatch(/English/i);
		expect(firstSection.querySelectorAll('.about-intro p')).toHaveLength(2);
	});

	it('renders a domain-grouped tech map with verified repository links', async () => {
		const { container } = await renderLoaded();

		const tech = container.querySelector('.about-tech');
		expect(tech).not.toBeNull();

		const rows = Array.from(
			container.querySelectorAll<HTMLElement>('.about-tech > li.about-tech-row')
		);
		expect(rows).toHaveLength(4);

		// Backend row reflects the verified MongoDB stacks (not the old SQLite claim).
		const backendText = norm(rows[0].querySelector('.about-tech-list')?.textContent);
		for (const tech of ['Kotlin', 'Ktor', 'Koin', 'MongoDB']) {
			expect(backendText).toContain(tech);
		}
		expect(backendText).not.toContain('Exposed/SQLite');
		expect(pageSource).not.toContain('Exposed/SQLite');

		const expected = [
			{
				domain: 'Backend',
				hrefs: [
					'https://github.com/Wikijito7/shiny-tribble',
					'https://github.com/Wikijito7/ecibot-server'
				]
			},
			{
				domain: 'Android',
				hrefs: [
					'https://github.com/Wikijito7/ProjectFinance-Android',
					'https://github.com/Wikijito7/didactic-potato'
				]
			},
			{
				domain: 'Web',
				hrefs: ['https://github.com/Wikijito7/ecibot-web']
			},
			{ domain: 'Embedded', hrefs: ['https://github.com/Wikijito7/effective-spork'] }
		];

		for (let i = 0; i < expected.length; i++) {
			const row = rows[i];
			expect(norm(row.querySelector('strong.about-tech-domain')?.textContent)).toBe(
				expected[i].domain
			);
			expect(row.querySelector('.about-tech-list')).not.toBeNull();

			const links = Array.from(row.querySelectorAll<HTMLAnchorElement>('.about-tech-list a'));
			expect(links.map((link) => link.getAttribute('href'))).toEqual(expected[i].hrefs);
			for (const link of links) {
				expect(link.getAttribute('target')).toBe('_blank');
				const rel = (link.getAttribute('rel') ?? '').split(/\s+/);
				expect(rel).toContain('noopener');
				expect(rel).toContain('noreferrer');
				expect(norm(link.textContent).length).toBeGreaterThan(0);
			}
		}

		// Web row is a website, not tooling: opencode-model-usage stays out.
		expect(pageSource).not.toContain('opencode-model-usage');
		expect(norm(rows[2].textContent)).not.toContain('opencode-model-usage');

		// Flat rows: no boxes, shadows, radius or backgrounds on .about-tech* rules.
		const techRuleBodies = Array.from(
			pageSource.matchAll(/\.about-tech(?:-[a-z]+)?(?:\s+a)?[^{}]*\{([^}]*)\}/g)
		).map((match) => match[1]);
		expect(techRuleBodies.length).toBeGreaterThanOrEqual(4);
		for (const body of techRuleBodies) {
			expect(body).not.toMatch(/box-shadow/);
			expect(body).not.toMatch(/border-radius/);
			expect(body).not.toMatch(/\bborder(?:-[a-z]+)?\s*:/);
			expect(body).not.toMatch(/(?:^|[;\s])background(?:-color)?\s*:/);
		}
	});

	it('CSS contract: .about-container top padding clears the fixed nav (>= 8em) on desktop and mobile', () => {
		// jsdom cannot measure fixed-position overlap or paint order, so this pins the
		// source-level CSS contract rather than asserting visual regressions.
		const containerRules = Array.from(pageSource.matchAll(/\.about-container\s*\{([^}]*)\}/g)).map(
			(match) => match[1]
		);
		expect(containerRules.length).toBeGreaterThanOrEqual(2);

		for (const body of containerRules) {
			const topPadding = topPaddingEmFromRule(body);
			expect(topPadding, `rule missing em-based top padding: ${body}`).not.toBeNull();
			expect(topPadding!).toBeGreaterThanOrEqual(MIN_NAV_CLEARANCE_EM);
		}

		const mobileBlock = mediaBlockBody(pageSource, /@media[^{]*max-width:\s*885px[^{]*/);
		const mobileRule = mobileBlock.match(/\.about-container\s*\{([^}]*)\}/);
		expect(mobileRule, 'missing mobile .about-container rule').not.toBeNull();
		const mobileTopPadding = topPaddingEmFromRule(mobileRule![1]);
		expect(mobileTopPadding, `mobile rule missing em-based top padding: ${mobileRule![1]}`).not.toBeNull();
		expect(mobileTopPadding!).toBeGreaterThanOrEqual(MIN_NAV_CLEARANCE_EM);
	});

	it('builds an evidence-ranked skills section with no numbers or SASS', async () => {
		const { container } = await renderLoaded();

		const sections = Array.from(
			container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
		);
		const skills = sections[1];
		expect(norm(skills.querySelector('.about-heading')?.textContent)).toBe('Skills & tech');

		const skillsText = norm(skills.textContent);

		// No percentages or metric counts anywhere in the Skills section.
		expect(skillsText).not.toMatch(/%/);
		expect(skillsText).not.toMatch(
			/\b(?:repos?|repositories|stars?|followers?|bytes?|commits?|contributions?|lines of code|loc)\b/i
		);
		// The only digits allowed are the verified hardware names ESP32 / ESP32S3.
		expect(skillsText.replace(/ESP32(?:S3)?/g, '')).not.toMatch(/\d/);

		// SASS stays out of the About page content.
		expect(skillsText).not.toMatch(/sass/i);
		// Source may mention the lowercase 'sass' className only to skip it in timeline hints.
		expect(pageSource).not.toMatch(/['"]SASS['"]/);
		expect(skills.querySelector('.sass')).toBeNull();

		// Primary dots come from getLanguages(): exactly the two primary entries.
		expect(api.getLanguages).toHaveBeenCalledTimes(1);
		const rows = Array.from(skills.querySelectorAll<HTMLElement>('.about-langs .row-langs'));
		expect(rows).toHaveLength(2);
		expect(rows.map((row) => norm(row.querySelector('p')?.textContent))).toEqual([
			'Kotlin',
			'TypeScript'
		]);

		// "Earlier work" is a flat plain-text line, not a box/pill/row.
		const earlierRule = pageSource.match(/\.about-earlier\s*\{([^}]*)\}/);
		expect(earlierRule).not.toBeNull();
		expect(earlierRule![1]).not.toMatch(/box-shadow|border|background/);
		const earlier = skills.querySelector('.about-earlier');
		expect(earlier).not.toBeNull();
		expect(earlier!.querySelectorAll('*')).toHaveLength(0);
	});

	it('timeline tech hints use canonical registry labels and skip SASS', async () => {
		const legacyJavascript: Language = {
			label: 'Javascript',
			className: 'javascript',
			color: '#f1e05a'
		};
		const sass: Language = { label: 'SASS', className: 'sass', color: '#c6538c' };
		const unknown: Language = {
			label: 'CustomLang',
			className: 'custom-lang',
			color: '#123456'
		};

		api.getProjects.mockResolvedValue([
			makeProject({
				id: 101,
				slug: 'legacy-js',
				title: 'Legacy JS',
				year: 2024,
				languages: [legacyJavascript],
				tags: ['Web']
			}),
			makeProject({
				id: 102,
				slug: 'style-only',
				title: 'Style Only',
				year: 2023,
				languages: [sass],
				tags: ['Styling']
			}),
			makeProject({
				id: 103,
				slug: 'custom-lang',
				title: 'Custom Lang',
				year: 2022,
				languages: [unknown],
				tags: ['Experimental']
			})
		]);

		const result = render(AboutPage);
		await waitFor(() => {
			expect(
				result.container.querySelectorAll('ol.about-timeline > li.timeline-item')
			).toHaveLength(3);
		});
		const { container } = result;

		const techTexts = Array.from(
			container.querySelectorAll<HTMLElement>('.timeline-tech')
		).map((element) => norm(element.textContent));
		expect(techTexts).toEqual(['JavaScript, Web', 'Styling', 'CustomLang, Experimental']);

		const timelineText = norm(container.querySelector('ol.about-timeline')?.textContent);
		expect(timelineText).toContain('JavaScript');
		expect(timelineText).not.toMatch(/Javascript/);
		expect(timelineText).not.toMatch(/sass/i);
	});

	it('CSS contract: glance aligns with the intro text column and the green wave top is taller', () => {
		// Source-level CSS contract: jsdom does not apply scoped Svelte CSS reliably.
		const glanceRule = pageSource.match(/\.about-glance\s*\{([^}]*)\}/);
		expect(glanceRule, 'missing .about-glance rule').not.toBeNull();
		const desktopMargin = glanceRule![1].match(/\bmargin(?:-left)?\s*:\s*([^;]+);/);
		expect(desktopMargin, 'missing desktop margin alignment on .about-glance').not.toBeNull();
		expect(desktopMargin![1]).toMatch(/calc\(\s*150px\s*\+\s*1\.75em\s*\)/);

		const introRule = pageSource.match(/\.about-intro\s*\{([^}]*)\}/);
		expect(introRule).not.toBeNull();
		expect(introRule![1]).toMatch(/gap\s*:\s*1\.75em/);

		const mobileBlock = mediaBlockBody(pageSource, /@media[^{]*max-width:\s*885px[^{]*/);
		const mobileGlance = mobileBlock.match(/\.about-glance\s*\{([^}]*)\}/);
		expect(mobileGlance, 'missing mobile .about-glance reset').not.toBeNull();
		expect(mobileGlance![1]).toMatch(/margin-left\s*:\s*0\b/);

		const waveTopRule = pageSource.match(/\.about-wave-top\s*\{([^}]*)\}/);
		expect(waveTopRule, 'missing .about-wave-top rule').not.toBeNull();
		const waveTopBody = waveTopRule![1];
		expect(waveTopBody).toMatch(/overflow\s*:\s*hidden/);
		const heightMatch = waveTopBody.match(/\bheight\s*:\s*(\d+(?:\.\d+)?)px/);
		expect(heightMatch, 'missing taller .about-wave-top height').not.toBeNull();
		expect(Number.parseFloat(heightMatch![1])).toBeGreaterThanOrEqual(100);
		const scaleMatch = waveTopBody.match(/scaleY\(\s*([0-9.]+)\s*\)/);
		expect(scaleMatch, 'missing base scaleY on .about-wave-top').not.toBeNull();
		const scale = Number.parseFloat(scaleMatch![1]);
		expect(scale).toBeGreaterThan(0.6);
		expect(scale).toBeLessThanOrEqual(1);
	});

	it('keeps SASS in the language registry but out of the About page', async () => {
		const { container } = await renderLoaded();

		// SASS remains in the registry fixture used for project cards.
		expect(LANGUAGES.some((entry) => entry.className === 'sass')).toBe(true);
		expect(api.getLanguages).toHaveBeenCalledTimes(1);

		// Source may mention the lowercase 'sass' className only to skip it in timeline hints.
		expect(pageSource).not.toMatch(/['"]SASS['"]/);
		expect((container.textContent ?? '').toLowerCase()).not.toContain('sass');
		expect(container.querySelector('.sass')).toBeNull();
	});

	it('removes dot separators and the GitHub mention from the about content', async () => {
		const { container } = await renderLoaded();

		const aboutContainer = container.querySelector('.about-container')!;
		expect(aboutContainer).not.toBeNull();
		const aboutText = norm(aboutContainer.textContent);

		// No middle-dot separators anywhere in the source or the rendered content.
		expect(pageSource).not.toContain('·');
		expect(aboutText).not.toContain('·');

		// The glance drops the GitHub handle entirely.
		const glance = aboutContainer.querySelector('.about-glance');
		expect(glance).not.toBeNull();
		const glanceText = norm(glance?.textContent);
		expect(glanceText).toBe('Android Tech Lead, Andalucía');
		expect(glanceText).not.toContain('GitHub:');
		expect(glanceText).not.toContain('Wikijito7');
		expect(pageSource).not.toContain('GitHub: Wikijito7');

		// Commas replace the old dot separators in the earlier-work and tools lines.
		expect(norm(aboutContainer.querySelector('.about-earlier')?.textContent)).toBe(
			'Java, Python, JavaScript'
		);
		expect(norm(aboutContainer.querySelector('.about-tools')?.textContent)).toBe(
			'Ktor, Koin, Jetpack Compose, OpenCode plugins'
		);
	});
});
