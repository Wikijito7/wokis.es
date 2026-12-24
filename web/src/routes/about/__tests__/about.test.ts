import { cleanup, render, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Language, Project } from '#lib/types';
import pageSource from '../+page.svelte?raw';
import AboutPage from '../+page.svelte';

// Vitest disables CSS processing by default (test.css is false), so `?raw` imports of
// stylesheet.css resolve to an empty module. Read the file verbatim from disk instead; the
// module specifier is computed so svelte-check needs no @types/node while Node's fs is used
// at test runtime only. The relative path goes four levels up from
// web/src/routes/about/__tests__/ to web/.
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

const APPROVED_P1 =
	"I'm mostly self-taught and have been writing code for over a decade, driven by curiosity: digging into new tech, taking on technical challenges, tuning performance, proposing architecture improvements and tinkering with new tools. I work with a modular architecture on Kotlin, Jetpack Compose, Room, Coroutines and Koin, test with JUnit and Mockk, and automate tasks with GitHub Actions plus small Python and Bash scripts for Linux and macOS.";
const APPROVED_P2 =
	"My focus stays on Android, with a lasting interest in good practices, performance, accessibility and modern tooling. Outside of code I'm usually reading science fiction, following space news, poking at my homelab or relaxing with a cat nearby. I'm based in Puerto Real (Cádiz) and work in both Spanish and English.";

const HERO_SENTENCE =
	'My day job is Android development in Kotlin. Backend services and HTTP APIs are mostly what I build on the side.';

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

// First matching `selector { ... }` block in a source string.
function cssRule(source: string, selector: string): string {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
	expect(match, `missing CSS rule for ${selector}`).not.toBeNull();
	return match![1];
}

function cssRuleOrNull(source: string, selector: string): string | null {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
	return match ? match[1] : null;
}

// Top-level (column-0) rule in the shared stylesheet, so nested media overrides
// or `#header-projects` selectors cannot satisfy the check by accident.
function topLevelRule(source: string, selector: string): string | null {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = source.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
	return match ? match[1] : null;
}

function aboutSections(container: HTMLElement): HTMLElement[] {
	return Array.from(
		container.querySelectorAll<HTMLElement>('.about-container > section.about-section')
	);
}

function sectionWithHeading(container: HTMLElement, heading: string): HTMLElement {
	const section = aboutSections(container).find(
		(candidate) =>
			norm(candidate.querySelector('.about-heading')?.textContent) === heading
	);
	expect(section, `missing section headed "${heading}"`).toBeDefined();
	return section!;
}

function textWithoutAnchors(element: HTMLElement): string {
	const clone = element.cloneNode(true) as HTMLElement;
	clone.querySelectorAll('a').forEach((anchor) => anchor.remove());
	return norm(clone.textContent);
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

	it('renders Nav before main, a hero header and a single h1 reading "Android Tech Lead"', async () => {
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

		const header = main!.querySelector('header');
		expect(header).not.toBeNull();
		expect(header!.parentElement).toBe(main);
		expect(
			Boolean(header!.compareDocumentPosition(aboutContainer!) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);

		const headings = container.querySelectorAll('h1');
		expect(headings).toHaveLength(1);
		expect(norm(headings[0].textContent)).toBe('Android Tech Lead');
		expect(headings[0].closest('header')).toBe(header);
	});

	it('renders the V9 hero: corrected sentence and the 350px ringless avatar inside the green header', async () => {
		const { container } = await renderLoaded();

		const header = container.querySelector('main > header');
		expect(header).not.toBeNull();

		const hero = header!.querySelector('.hero');
		expect(hero).not.toBeNull();

		const avatar = header!.querySelector<HTMLImageElement>('img.avatar');
		expect(avatar).not.toBeNull();
		expect(avatar!.getAttribute('src')).toBe('/img/me.jpg');
		expect(norm(avatar!.getAttribute('alt')).length).toBeGreaterThan(0);
		expect(avatar!.closest('.about-container')).toBeNull();
		expect(avatar!.closest('section')).toBeNull();
		// The avatar lives in the hero, not in the "Who I am" section.
		expect(sectionWithHeading(container, 'Who I am').querySelector('img')).toBeNull();

		const heroText = header!.querySelector('.hero-text');
		expect(heroText).not.toBeNull();
		expect(norm(heroText!.querySelector('h1')?.textContent)).toBe('Android Tech Lead');
		const heroLine = heroText!.querySelector<HTMLElement>('.hero-line');
		expect(heroLine).not.toBeNull();
		expect(norm(heroLine!.textContent)).toBe(HERO_SENTENCE);

		// Source-level CSS: 350px avatar with no ring (border 0, no shadow/outline).
		const avatarRule = cssRule(pageSource, 'header .avatar');
		expect(avatarRule).toMatch(/width:\s*350px/);
		expect(avatarRule).toMatch(/border:\s*0\b/);
		expect(avatarRule).toMatch(/border-radius:\s*50%/);
		expect(avatarRule).not.toMatch(/box-shadow|outline|border-color/);
		expect(pageSource).not.toMatch(/box-shadow/);
		expect(pageSource).not.toContain('about-avatar');
	});

	it('CSS contract: the green hero header uses the global 5em top padding and white 2.5em h1', () => {
		// jsdom does not apply the global stylesheet or scoped Svelte CSS to the
		// rendered tree reliably, so this pins the stylesheet source contract.
		expect(stylesheetSource).toMatch(/--nav_background:\s*#006936/i);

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
		expect(heroRule).toMatch(/text-align:\s*left/);

		const heroLineRule = cssRuleOrNull(pageSource, 'header .hero-line');
		expect(heroLineRule, 'missing header .hero-line rule').not.toBeNull();
		expect(heroLineRule!).toMatch(/color:\s*var\(--text-color\)/);
	});

	it('renders exactly two natural waves: green gradient after the header and dark gradient after the container', async () => {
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
		const greenWave = greenWaves[0];
		const darkWave = darkWaves[0];

		// The green wave is a natural #006936 gradient pull, no wrapper hacks.
		const greenStops = Array.from(greenWave.querySelectorAll('stop')).map((stop) =>
			stop.getAttribute('stop-color')
		);
		expect(greenStops.length).toBeGreaterThan(0);
		for (const stop of greenStops) {
			expect(normalizedColor(stop!)).toBe(normalizedColor('#006936'));
		}
		const darkStops = Array.from(darkWave.querySelectorAll('stop')).map((stop) =>
			stop.getAttribute('stop-color')
		);
		expect(darkStops.length).toBeGreaterThan(0);
		for (const stop of darkStops) {
			expect(normalizedColor(stop!)).toBe(normalizedColor('#1b1f24'));
		}

		const header = main.querySelector('header')!;
		const aboutContainer = main.querySelector('.about-container')!;

		// Both waves are direct children of main: header -> green wave -> container -> dark wave.
		expect(greenWave.parentElement).toBe(main);
		expect(darkWave.parentElement).toBe(main);
		expect(
			Boolean(header.compareDocumentPosition(greenWave) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(greenWave.compareDocumentPosition(aboutContainer) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(
				aboutContainer.compareDocumentPosition(darkWave) & Node.DOCUMENT_POSITION_FOLLOWING
			)
		).toBe(true);
		expect(main.lastElementChild).toBe(darkWave);

		// No .about-wave-top wrapper, scaleY/opacity hacks or legacy band.
		expect(main.querySelector('.about-wave-top')).toBeNull();
		expect(greenWave.closest('.about-wave-top')).toBeNull();
		expect(pageSource).not.toContain('about-wave-top');
		expect(pageSource).not.toMatch(/scaleY\s*\(/);

		expect(pageSource).toMatch(
			/<\/header>\s*<Wave variant="green" \/>\s*<div class="about-container">/
		);
		expect(pageSource).toMatch(/<\/div>\s*<Wave variant="dark" \/>\s*<\/main>/);
	});

	it('renders the Footer with exactly three column divs after main', async () => {
		const { container } = await renderLoaded();

		const main = container.querySelector('main')!;
		const footer = container.querySelector('footer');
		expect(footer).not.toBeNull();
		expect(Boolean(main.compareDocumentPosition(footer!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
			true
		);
		const content = footer?.querySelector<HTMLElement>('#footercontent');
		expect(content).not.toBeNull();

		const columns = Array.from(content?.children ?? []).filter(
			(child): child is HTMLElement => child.tagName === 'DIV'
		);
		expect(columns).toHaveLength(3);
		expect(footer?.querySelectorAll('#footercontent > div')).toHaveLength(3);
	});

	it('renders exactly three sections with the V9 headings as h2 elements', async () => {
		const { container } = await renderLoaded();

		const sections = aboutSections(container);
		expect(sections).toHaveLength(3);

		const headings = sections.map((section) => section.querySelector('.about-heading'));
		expect(headings.map((heading) => norm(heading?.textContent))).toEqual([
			'Who I am',
			'Skills & tech',
			'Projects & experience'
		]);
		for (const heading of headings) {
			expect(heading?.tagName).toBe('H2');
		}

		// No legacy "now" section.
		expect(pageSource).not.toContain('about-now');
		expect(pageSource).not.toContain("What I'm up to");
		expect(container.querySelectorAll('.about-now, .about-now-item, .about-now-card')).toHaveLength(
			0
		);
	});

	it('renders the approved "Who I am" copy verbatim in exactly two paragraphs with no links or avatar', async () => {
		const { container } = await renderLoaded();

		const who = sectionWithHeading(container, 'Who I am');
		// The heading is an h2, so the section has exactly two <p> elements.
		const whoParagraphs = Array.from(who.querySelectorAll('p'));
		expect(whoParagraphs).toHaveLength(2);

		expect(norm(whoParagraphs[0].textContent)).toBe(APPROVED_P1);
		expect(norm(whoParagraphs[1].textContent)).toBe(APPROVED_P2);

		// Plain prose: no links, no avatar/image in this section.
		expect(who.querySelectorAll('a')).toHaveLength(0);
		expect(who.querySelectorAll('img, .avatar, .about-avatar')).toHaveLength(0);

		// No home-page prose, greetings or contact lines.
		const whoText = norm(who.textContent);
		expect(whoText).not.toMatch(/\b(hi|hey|hello)\b/i);
		expect(whoText).not.toContain("I'm Wokis");
		expect(whoText).not.toContain('I love cats and Space');
		expect(whoText).not.toContain('You can check my work down below!');
		const aboutText = norm(container.querySelector('.about-container')?.textContent);
		expect(aboutText).not.toContain("I'm Wokis! My real name is Cristian");
		expect(aboutText.toLowerCase()).not.toContain('contact me by');
	});

	it('keeps the intro facts, no CV/metric leakage and no home-page phrases in source', async () => {
		const { container } = await renderLoaded();

		const who = sectionWithHeading(container, 'Who I am');
		const introText = norm(who.textContent);

		expect(introText).toMatch(/Puerto Real/);
		expect(introText).toMatch(/Cádiz|Cadiz/);
		expect(introText).toMatch(/Spanish/i);
		expect(introText).toMatch(/English/i);

		// Real-voice themes.
		expect(introText).toMatch(/self-taught/i);
		expect(introText).toMatch(/over a decade/i);
		expect(introText).toMatch(/curiosity/i);
		expect(introText).toMatch(/technical challenges/i);
		expect(introText).toMatch(/performance/i);
		expect(introText).toMatch(/architecture/i);
		expect(introText).toMatch(/accessibility/i);
		expect(introText).toMatch(/Android/);
		expect(introText).toMatch(/good practices/i);
		expect(introText).toMatch(/tinkering/i);
		expect(introText).toMatch(/\bcat\b|science fiction|space news|homelab/i);

		// No metrics, percentages, digits or em/en-dashes in the Who I am copy.
		expect(introText).not.toMatch(/%/);
		expect(introText).not.toMatch(/\d/);
		expect(introText).not.toMatch(/[—–]/);
		expect(introText).not.toContain('·');
		expect(introText).not.toContain('---');

		// No job titles or role timeline inside the intro copy.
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

		// No numeric experience claims or hardcoded years in the page source.
		expect(pageSource).not.toMatch(/\b\d+\+?\s*(?:years?|yrs?|años?|decade)\b/i);
		expect(pageSource).not.toMatch(/\b(?:19|20)\d{2}\b/);

		// No home-page phrases anywhere in the page source.
		for (const homePhrase of [
			"Hi, I'm Wokis!",
			'You can check my work down below!',
			"I'm Wokis! My real name is Cristian",
			'I love cats and Space'
		]) {
			expect(pageSource).not.toContain(homePhrase);
		}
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

		const toolsText = norm(tools?.textContent);
		expect(toolsText).not.toContain('Arduino');
		expect(toolsText).not.toContain('ESP32');
		expect(toolsText).not.toContain('SvelteKit');
		expect(toolsText).not.toContain('·');
	});

	it('renders six domain-grouped tech rows with verified repository links and no unlinked repo names', async () => {
		const { container } = await renderLoaded();

		const skills = sectionWithHeading(container, 'Skills & tech');
		const tech = skills.querySelector('.about-tech');
		expect(tech).not.toBeNull();

		const rows = Array.from(skills.querySelectorAll<HTMLElement>('.about-tech > li.about-tech-row'));
		expect(rows).toHaveLength(6);

		const expected = [
			{
				domain: 'Backend',
				repos: ['shiny-tribble', 'ecibot-server'],
				hrefs: [
					'https://github.com/Wikijito7/shiny-tribble',
					'https://github.com/Wikijito7/ecibot-server'
				],
				text: 'Kotlin, Ktor, Koin, MongoDB, shiny-tribble, ecibot-server'
			},
			{
				domain: 'Android',
				repos: ['ProjectFinance-Android'],
				hrefs: ['https://github.com/Wikijito7/ProjectFinance-Android'],
				text: 'Jetpack Compose, Koin, Ktor client, ProjectFinance-Android'
			},
			{
				domain: 'Web',
				repos: ['ecibot-web'],
				hrefs: ['https://github.com/Wikijito7/ecibot-web'],
				text: 'SvelteKit, TypeScript, ecibot-web'
			},
			{
				domain: 'Embedded',
				repos: ['effective-spork'],
				hrefs: ['https://github.com/Wikijito7/effective-spork'],
				text: 'ESP32S3, C++, effective-spork'
			},
			{
				domain: 'Tooling',
				repos: ['opencode-model-usage'],
				hrefs: ['https://github.com/Wikijito7/opencode-model-usage'],
				text: 'TypeScript, OpenCode plugins, opencode-model-usage'
			},
			{
				domain: 'AI Harnesses',
				repos: ['skills-and-agents'],
				hrefs: ['https://github.com/Wikijito7/skills-and-agents'],
				text: 'TypeScript, Markdown, skills-and-agents'
			}
		];

		for (let i = 0; i < expected.length; i++) {
			const row = rows[i];
			expect(norm(row.querySelector('.about-tech-domain')?.textContent)).toBe(expected[i].domain);
			const list = row.querySelector<HTMLElement>('.about-tech-list');
			expect(list).not.toBeNull();
			expect(norm(list!.textContent)).toBe(expected[i].text);

			const links = Array.from(row.querySelectorAll<HTMLAnchorElement>('.about-tech-list a'));
			expect(links.map((link) => link.getAttribute('href'))).toEqual(expected[i].hrefs);
			expect(links.map((link) => norm(link.textContent))).toEqual(expected[i].repos);
			for (const link of links) {
				expect(link.getAttribute('target')).toBe('_blank');
				const rel = (link.getAttribute('rel') ?? '').split(/\s+/);
				expect(rel).toContain('noopener');
				expect(rel).toContain('noreferrer');
				expect(norm(link.textContent).length).toBeGreaterThan(0);
			}

			// Every named repo is linked: removing anchors leaves no repo name as plain text.
			const plainText = textWithoutAnchors(list!);
			for (const repo of expected[i].repos) {
				expect(plainText).not.toContain(repo);
			}
		}

		// Exact set of external repo links across the section.
		const allRepoLinks = anchors(skills)
			.filter((anchor) => /^https:\/\/github\.com\/Wikijito7\//.test(anchor.getAttribute('href') ?? ''))
			.map((anchor) => anchor.getAttribute('href'));
		expect(allRepoLinks).toEqual(expected.flatMap((entry) => entry.hrefs));

		// Retired / off-contract plugins stay out of the page.
		for (const forbidden of [
			'opencode-wlib',
			'opencode-notification',
			'opencode-persona-injector'
		]) {
			expect(pageSource).not.toContain(forbidden);
			expect(norm(container.textContent)).not.toContain(forbidden);
		}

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
		expect(
			container.querySelectorAll('.timeline-summary, .timeline-desc, .timeline-description')
		).toHaveLength(0);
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

	it('timeline tech hints use canonical registry labels and skip SASS with comma separators', async () => {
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
		for (const hint of techTexts) {
			expect(hint).not.toContain('·');
		}

		const timelineText = norm(container.querySelector('ol.about-timeline')?.textContent);
		expect(timelineText).toContain('JavaScript');
		expect(timelineText).not.toMatch(/Javascript/);
		expect(timelineText).not.toMatch(/sass/i);
	});

	it('has no socials/contact section and zero Twitter mentions inside .about-container', async () => {
		const { container } = await renderLoaded();

		const aboutContainer = container.querySelector('.about-container')!;
		expect(aboutContainer).not.toBeNull();

		for (const heading of Array.from(
			aboutContainer.querySelectorAll('[role="heading"], h1, h2, h3, h4')
		)) {
			expect(norm(heading.textContent)).not.toMatch(/get in touch|contact|socials|social links/i);
		}

		expect(aboutContainer.querySelector('.about-socials, .about-social, .about-contact')).toBeNull();
		expect(aboutContainer.textContent?.toLowerCase() ?? '').not.toContain('twitter');
		expect(anchors(aboutContainer).some((a) => /twitter/i.test(a.getAttribute('href') ?? ''))).toBe(
			false
		);
		expect(aboutContainer.querySelector('.fa-twitter')).toBeNull();

		const contentAnchors = anchors(aboutContainer);
		expect(
			contentAnchors.some((a) => (a.getAttribute('href') ?? '').startsWith('mailto:'))
		).toBe(false);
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

		const timelineItemRule = cssRuleOrNull(pageSource, '.timeline-item');
		expect(timelineItemRule).not.toBeNull();
		expect(timelineItemRule!).not.toMatch(/box-shadow|background|border|transform/);
	});

	it('fixes section spacing, plain lines and timeline/editorial CSS in source', async () => {
		const { container } = await renderLoaded();

		const sections = aboutSections(container);
		expect(sections).toHaveLength(3);
		for (const section of sections) {
			// Scoped CSS may not be applied by jsdom; tolerate '' while checking real browsers.
			expect(['', '0px']).toContain(getComputedStyle(section).margin);
		}

		const sectionRule = cssRule(pageSource, '.about-section');
		expect(sectionRule).toMatch(/margin:\s*0\b/);

		const toolsRule = cssRule(pageSource, '.about-tools');
		expect(toolsRule).not.toMatch(/background|border|box-shadow/);

		const earlierRule = cssRule(pageSource, '.about-earlier');
		expect(earlierRule).not.toMatch(/box-shadow|border|background/);

		const timelineRule = cssRule(pageSource, '.about-timeline');
		expect(timelineRule).toMatch(/border-left:\s*2px solid var\(--card_border\)/);

		const headingRule = cssRule(pageSource, '.about-heading');
		expect(headingRule).toMatch(/font-size:\s*2em/);
		// The heading underline was removed; no border-bottom may return.
		expect(headingRule).not.toMatch(/border-bottom/);
		expect(headingRule).toMatch(/color:\s*var\(--nav_background\)/);

		expect(pageSource).toMatch(/@media[^{]*max-width:\s*885px/);
		expect(pageSource).not.toContain('--secondarycolor');
	});

	it('CSS contract: neutral body text with green headings and accents', () => {
		// jsdom cannot resolve scoped Svelte CSS custom properties across selectors
		// reliably, so this pins the source-level colour token contract instead.
		expect(pageSource).toContain('--about-text: #1b1f24');

		for (const selector of [
			'.who p',
			'.about-lead',
			'.about-status',
			'.about-tools',
			'.about-earlier',
			'.about-tech-row',
			'.timeline-year',
			'.timeline-tech'
		]) {
			expect(cssRule(pageSource, selector), `${selector} should use neutral --about-text`).toContain(
				'color: var(--about-text)'
			);
		}

		for (const selector of [
			'.about-heading',
			'.about-tech-domain',
			'.about-tech-list a',
			'.timeline-title a'
		]) {
			expect(
				cssRule(pageSource, selector),
				`${selector} should use green var(--nav_background)`
			).toContain('color: var(--nav_background)');
		}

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
		expect(pageSource).not.toMatch(/<[^>]+\son[a-z]+\s*=/i);
		expect(pageSource).toContain('<svelte:head>');
	});

	it('removes the legacy V9 design artifacts from the page', async () => {
		const { container } = await renderLoaded();

		for (const legacy of [
			'about-wave-top',
			'about-band',
			'about-glance',
			'about-title',
			'about-intro',
			'about-bio',
			'about-avatar',
			'#eaf7ef',
			'sr-only',
			'Andalucía'
		]) {
			expect(pageSource, `page source still contains ${legacy}`).not.toContain(legacy);
		}

		expect(
			container.querySelector(
				'.about-wave-top, .about-band, .about-glance, .about-title, .about-intro, .about-bio, .about-avatar, .sr-only'
			)
		).toBeNull();
		expect(norm(container.textContent)).not.toContain('Andalucía');
		expect(norm(container.textContent)).not.toContain('Android Tech Lead, Andalucía');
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

	it('builds an evidence-ranked skills section with no numbers, no SASS and no dashes or middle dots', async () => {
		const { container } = await renderLoaded();

		const skills = sectionWithHeading(container, 'Skills & tech');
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
		expect(skills.querySelector('.sass')).toBeNull();

		// No dashes, middle dots or markdown separators in the rendered page.
		const aboutText = norm(container.querySelector('.about-container')?.textContent);
		for (const text of [skillsText, aboutText]) {
			expect(text).not.toContain('·');
			expect(text).not.toMatch(/[—–]/);
			expect(text).not.toContain('---');
		}
		expect(pageSource).not.toContain('·');
		expect(pageSource).not.toMatch(/[—–]/);
		expect(pageSource).not.toContain('---');

		// No legacy GitHub handle field survives in the page.
		expect(pageSource).not.toContain('GitHub: Wikijito7');
		expect(aboutText).not.toContain('GitHub:');
	});
});
