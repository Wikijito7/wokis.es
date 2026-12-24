import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isHttpError } from '@sveltejs/kit';
import {
	clearDataCache,
	hasProjectsCache,
	peekLanguages,
	peekMoreProjects,
	peekProject,
	peekProjects
} from '#lib/dataCache';
import type { Language, Project } from '#lib/types';
import { load as homeLoad } from '../+page.js';
import { load as projectsLoad } from '../projects/+page.js';
import { load as aboutLoad } from '../about/+page.js';
import { load as detailLoad } from '../projects/[slug]/+page.js';
import homeLoadSource from '../+page.js?raw';
import projectsLoadSource from '../projects/+page.js?raw';
import aboutLoadSource from '../about/+page.js?raw';
import detailLoadSource from '../projects/[slug]/+page.js?raw';
import homePageSource from '../+page.svelte?raw';
import projectsPageSource from '../projects/+page.svelte?raw';
import aboutPageSource from '../about/+page.svelte?raw';
import detailPageSource from '../projects/[slug]/+page.svelte?raw';

const language: Language = { label: 'Kotlin', className: 'kotlin', color: '#A97BFF' };

function makeProject(overrides: Partial<Project> & Pick<Project, 'id' | 'slug'>): Project {
	return {
		title: `Project ${overrides.id}`,
		featuredTitle: null,
		description: [{ type: 'text', text: `Description ${overrides.id}` }],
		longDescription: [],
		image: `/images/${overrides.slug}.png`,
		imageAlt: `${overrides.slug} screenshot`,
		gallery: [],
		sections: [],
		year: null,
		languages: [language],
		tags: [],
		links: [],
		visible: true,
		featured: false,
		sortOrder: overrides.id,
		...overrides
	};
}

function createResponse(body: unknown, status = 200, statusText = 'OK'): Response {
	const headers = new Headers();
	headers.set('content-type', 'application/json');

	return {
		ok: status >= 200 && status < 300,
		status,
		statusText,
		headers,
		json: async () => body,
		text: async () => JSON.stringify(body)
	} as unknown as Response;
}

function getFetchMock() {
	const fetchMock = vi.fn();
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

function getRequestedUrls(fetchMock: ReturnType<typeof vi.fn>): string[] {
	return fetchMock.mock.calls.map(([url]) => url as string);
}

beforeEach(() => {
	clearDataCache();
});

afterEach(() => {
	clearDataCache();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('universal loads warm the data cache before the page renders', () => {
	it('home load fetches projects and warms peekProjects', async () => {
		const projects = [makeProject({ id: 1, slug: 'ecibot', featured: true })];
		const fetchMock = getFetchMock();
		fetchMock.mockResolvedValue(createResponse(projects));

		await expect(homeLoad({})).resolves.toBeUndefined();

		expect(getRequestedUrls(fetchMock)).toEqual(['/api/projects']);
		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual(projects);
	});

	it('projects load fetches projects and warms peekProjects', async () => {
		const projects = [makeProject({ id: 1, slug: 'ecibot' })];
		const fetchMock = getFetchMock();
		fetchMock.mockResolvedValue(createResponse(projects));

		await expect(projectsLoad({})).resolves.toBeUndefined();

		expect(getRequestedUrls(fetchMock)).toEqual(['/api/projects']);
		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual(projects);
	});

	it('about load fetches languages and projects and warms both caches', async () => {
		const languages = [language, { label: 'Java', className: 'java', color: null }];
		const projects = [makeProject({ id: 1, slug: 'ecibot' })];
		const fetchMock = getFetchMock();
		fetchMock.mockImplementation(async (url: string) => {
			if (url === '/api/languages') return createResponse(languages);
			if (url === '/api/projects') return createResponse(projects);
			throw new Error(`Unexpected URL: ${url}`);
		});

		await expect(aboutLoad({})).resolves.toBeUndefined();

		expect(getRequestedUrls(fetchMock).slice().sort()).toEqual([
			'/api/languages',
			'/api/projects'
		]);
		expect(peekLanguages()).toEqual(languages);
		expect(peekProjects()).toEqual(projects);
		expect(hasProjectsCache()).toBe(true);
	});

	it('detail load fetches the current project and the project list and warms both caches', async () => {
		const project = makeProject({ id: 1, slug: 'project-finance' });
		const sibling = makeProject({ id: 2, slug: 'ecibot' });
		const projects = [project, sibling];
		const fetchMock = getFetchMock();
		fetchMock.mockImplementation(async (url: string) => {
			if (url === '/api/projects/project-finance') return createResponse(project);
			if (url === '/api/projects') return createResponse(projects);
			throw new Error(`Unexpected URL: ${url}`);
		});

		await expect(detailLoad({ params: { slug: 'project-finance' } })).resolves.toBeUndefined();

		expect(getRequestedUrls(fetchMock).slice().sort()).toEqual([
			'/api/projects',
			'/api/projects/project-finance'
		]);
		expect(peekProject('project-finance')).toEqual(project);
		expect(peekProjects()).toEqual(projects);
		expect(peekMoreProjects('project-finance').map((entry) => entry.slug)).toEqual(['ecibot']);
		expect(hasProjectsCache()).toBe(true);
	});
});

describe('Kit load-event fetch is threaded through to the API getters', () => {
	it('home load calls the event fetch for /api/projects, not global fetch, and warms peekProjects', async () => {
		const projects = [makeProject({ id: 1, slug: 'ecibot', featured: true })];
		const globalFetch = getFetchMock();
		globalFetch.mockResolvedValue(createResponse([]));
		const loadFetch = vi.fn();
		loadFetch.mockResolvedValue(createResponse(projects));

		await expect(homeLoad({ fetch: loadFetch })).resolves.toBeUndefined();

		expect(getRequestedUrls(loadFetch)).toEqual(['/api/projects']);
		expect(globalFetch).not.toHaveBeenCalled();
		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual(projects);
	});

	it('projects load calls the event fetch for /api/projects, not global fetch, and warms peekProjects', async () => {
		const projects = [makeProject({ id: 1, slug: 'ecibot' })];
		const globalFetch = getFetchMock();
		globalFetch.mockResolvedValue(createResponse([]));
		const loadFetch = vi.fn();
		loadFetch.mockResolvedValue(createResponse(projects));

		await expect(projectsLoad({ fetch: loadFetch })).resolves.toBeUndefined();

		expect(getRequestedUrls(loadFetch)).toEqual(['/api/projects']);
		expect(globalFetch).not.toHaveBeenCalled();
		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual(projects);
	});

	it('about load calls the event fetch for languages and projects, not global fetch, and warms both caches', async () => {
		const languages = [language, { label: 'Java', className: 'java', color: null }];
		const projects = [makeProject({ id: 1, slug: 'ecibot' })];
		const globalFetch = getFetchMock();
		globalFetch.mockResolvedValue(createResponse([]));
		const loadFetch = vi.fn();
		loadFetch.mockImplementation(async (url: string) => {
			if (url === '/api/languages') return createResponse(languages);
			if (url === '/api/projects') return createResponse(projects);
			throw new Error(`Unexpected URL: ${url}`);
		});

		await expect(aboutLoad({ fetch: loadFetch })).resolves.toBeUndefined();

		expect(getRequestedUrls(loadFetch).slice().sort()).toEqual([
			'/api/languages',
			'/api/projects'
		]);
		expect(globalFetch).not.toHaveBeenCalled();
		expect(peekLanguages()).toEqual(languages);
		expect(peekProjects()).toEqual(projects);
		expect(hasProjectsCache()).toBe(true);
	});

	it('detail load calls the event fetch for the project and list, not global fetch, and warms all caches', async () => {
		const project = makeProject({ id: 1, slug: 'project-finance' });
		const sibling = makeProject({ id: 2, slug: 'ecibot' });
		const projects = [project, sibling];
		const globalFetch = getFetchMock();
		globalFetch.mockResolvedValue(createResponse([]));
		const loadFetch = vi.fn();
		loadFetch.mockImplementation(async (url: string) => {
			if (url === '/api/projects/project-finance') return createResponse(project);
			if (url === '/api/projects') return createResponse(projects);
			throw new Error(`Unexpected URL: ${url}`);
		});

		await expect(
			detailLoad({ fetch: loadFetch, params: { slug: 'project-finance' } })
		).resolves.toBeUndefined();

		expect(getRequestedUrls(loadFetch).slice().sort()).toEqual([
			'/api/projects',
			'/api/projects/project-finance'
		]);
		expect(globalFetch).not.toHaveBeenCalled();
		expect(peekProject('project-finance')).toEqual(project);
		expect(peekProjects()).toEqual(projects);
		expect(peekMoreProjects('project-finance').map((entry) => entry.slug)).toEqual(['ecibot']);
		expect(hasProjectsCache()).toBe(true);
	});

	it('detail load with an empty slug skips the project request and still warms the project list', async () => {
		const projects = [makeProject({ id: 1, slug: 'ecibot' })];
		const globalFetch = getFetchMock();
		globalFetch.mockResolvedValue(createResponse([]));

		for (const params of [{}, { slug: '' }]) {
			clearDataCache();
			const loadFetch = vi.fn();
			loadFetch.mockImplementation(async (url: string) => {
				if (url === '/api/projects') return createResponse(projects);
				throw new Error(`Unexpected URL: ${url}`);
			});

			await expect(detailLoad({ fetch: loadFetch, params })).resolves.toBeUndefined();

			const urls = getRequestedUrls(loadFetch);
			expect(urls).toEqual(['/api/projects']);
			expect(urls).not.toContain('/api/projects/');
			expect(hasProjectsCache()).toBe(true);
			expect(peekProjects()).toEqual(projects);
			expect(peekProject('')).toBeNull();
			expect(globalFetch).not.toHaveBeenCalled();
		}
	});

	it('a rejecting event fetch is swallowed by every load and leaves caches untouched', async () => {
		const globalFetch = getFetchMock();
		globalFetch.mockResolvedValue(createResponse([]));
		const loadFetch = vi.fn();
		loadFetch.mockRejectedValue(new Error('Kit fetch failed'));

		await expect(homeLoad({ fetch: loadFetch })).resolves.toBeUndefined();
		expect(hasProjectsCache()).toBe(false);
		expect(peekProjects()).toEqual([]);

		await expect(projectsLoad({ fetch: loadFetch })).resolves.toBeUndefined();
		expect(hasProjectsCache()).toBe(false);
		expect(peekProjects()).toEqual([]);

		await expect(aboutLoad({ fetch: loadFetch })).resolves.toBeUndefined();
		expect(peekLanguages()).toEqual([]);
		expect(peekProjects()).toEqual([]);

		await expect(
			detailLoad({ fetch: loadFetch, params: { slug: 'project-finance' } })
		).resolves.toBeUndefined();
		expect(peekProject('project-finance')).toBeNull();
		expect(peekMoreProjects('project-finance')).toEqual([]);
		expect(hasProjectsCache()).toBe(false);

		expect(globalFetch).not.toHaveBeenCalled();
		expect(getRequestedUrls(loadFetch)).toEqual([
			'/api/projects',
			'/api/projects',
			'/api/languages',
			'/api/projects',
			'/api/projects/project-finance',
			'/api/projects'
		]);
	});
});

describe('universal loads swallow failures via Promise.allSettled', () => {
	it('home load does not throw on a 404 and leaves the cache untouched', async () => {
		const fetchMock = getFetchMock();
		fetchMock.mockResolvedValue(
			createResponse({ error: 'Projects unavailable' }, 500, 'Internal Server Error')
		);

		await expect(homeLoad({})).resolves.toBeUndefined();

		expect(hasProjectsCache()).toBe(false);
		expect(peekProjects()).toEqual([]);
	});

	it('projects load does not throw when fetch rejects and leaves the cache untouched', async () => {
		const fetchMock = getFetchMock();
		fetchMock.mockRejectedValue(new Error('Network down'));

		await expect(projectsLoad({})).resolves.toBeUndefined();

		expect(hasProjectsCache()).toBe(false);
		expect(peekProjects()).toEqual([]);
	});

	it('about load still warms projects when languages fail, and never throws', async () => {
		const projects = [makeProject({ id: 1, slug: 'ecibot' })];
		const fetchMock = getFetchMock();
		fetchMock.mockImplementation(async (url: string) => {
			if (url === '/api/languages') {
				return createResponse({ error: 'Languages unavailable' }, 500, 'Internal Server Error');
			}
			if (url === '/api/projects') return createResponse(projects);
			throw new Error(`Unexpected URL: ${url}`);
		});

		await expect(aboutLoad({})).resolves.toBeUndefined();

		expect(peekLanguages()).toEqual([]);
		expect(peekProjects()).toEqual(projects);
		expect(hasProjectsCache()).toBe(true);
	});

	it('detail load rejects with a 404 HttpError when the project is missing but still warms the project list', async () => {
		const sibling = makeProject({ id: 2, slug: 'ecibot' });
		const fetchMock = getFetchMock();
		fetchMock.mockImplementation(async (url: string) => {
			if (url === '/api/projects/project-finance') {
				return createResponse({ error: 'Project not found' }, 404, 'Not Found');
			}
			if (url === '/api/projects') return createResponse([sibling]);
			throw new Error(`Unexpected URL: ${url}`);
		});

		const error = await detailLoad({ params: { slug: 'project-finance' } }).then(
			() => null,
			(reason: unknown) => reason
		);
		expect(error).not.toBeNull();
		expect(isHttpError(error, 404)).toBe(true);
		expect((error as { status: number }).status).toBe(404);
		expect((error as { body: { message?: string } }).body.message).toBe('Not Found');

		expect(peekProject('project-finance')).toBeNull();
		expect(peekProjects()).toEqual([sibling]);
		expect(hasProjectsCache()).toBe(true);
	});

	it('detail load does not throw when every fetch rejects and leaves all caches untouched', async () => {
		const fetchMock = getFetchMock();
		fetchMock.mockRejectedValue(new Error('Network down'));

		await expect(detailLoad({ params: { slug: 'project-finance' } })).resolves.toBeUndefined();

		expect(peekProject('project-finance')).toBeNull();
		expect(hasProjectsCache()).toBe(false);
		expect(peekProjects()).toEqual([]);
	});
});

describe('navigation flash source contracts', () => {
	it('every +page.js exports an async load that destructures fetch and passes it to the required getters', () => {
		const cases: Array<{
			name: string;
			source: string;
			getters: string[];
			needsParams?: boolean;
		}> = [
			{ name: 'home', source: homeLoadSource, getters: ['getProjects'] },
			{ name: 'projects', source: projectsLoadSource, getters: ['getProjects'] },
			{
				name: 'about',
				source: aboutLoadSource,
				getters: ['getLanguages', 'getProjects']
			},
			{
				name: 'detail',
				source: detailLoadSource,
				getters: ['getProject', 'getProjects'],
				needsParams: true
			}
		];

		for (const { name, source, getters, needsParams } of cases) {
			expect(source, `${name} load must export async function load`).toMatch(
				/export\s+async\s+function\s+load\b/
			);
			const destructured =
				source.match(/export\s+async\s+function\s+load\s*\(\s*\{([^}]*)\}\s*\)/)?.[1] ?? '';
			expect(destructured, `${name} load must destructure fetch`).toMatch(/\bfetch\b/);
			if (needsParams) {
				expect(destructured, `${name} load must destructure params`).toMatch(/\bparams\b/);
			}
			expect(source, `${name} load must await Promise.allSettled`).toMatch(
				/Promise\.allSettled\(\s*\[/
			);
			expect((source.match(/Promise\.allSettled\(/g) ?? []).length, `${name} single allSettled`).toBe(1);
			for (const getter of getters) {
				expect(source, `${name} load must pass fetch to ${getter}`).toMatch(
					new RegExp(`\\b${getter}\\s*\\([^)]*\\bfetch\\b[^)]*\\)`)
				);
			}
		}

		// A broken project slug must render the custom 404 via Kit's error helper,
		// gated on a 404 ApiError so other failures are still swallowed.
		expect(detailLoadSource, 'detail load must throw a 404 via error(404, Not Found)').toMatch(
			/error\s*\(\s*404\s*,\s*['"]Not Found['"]\s*\)/
		);
		expect(detailLoadSource, 'detail load must gate on ApiError').toMatch(/\bApiError\b/);
		expect(detailLoadSource, 'detail load must gate on status === 404').toMatch(
			/\.status\s*===\s*404/
		);
	});

	it('each .svelte page seeds its initial state from the data cache helpers', () => {
		const cases: Array<{
			name: string;
			source: string;
			helpers: string[];
		}> = [
			{ name: 'home', source: homePageSource, helpers: ['peekProjects'] },
			{ name: 'projects', source: projectsPageSource, helpers: ['peekProjects'] },
			{
				name: 'about',
				source: aboutPageSource,
				helpers: ['peekLanguages', 'peekProjects', 'hasProjectsCache']
			},
			{
				name: 'detail',
				source: detailPageSource,
				helpers: ['peekProject', 'peekMoreProjects']
			}
		];

		for (const { name, source, helpers } of cases) {
			expect(source, `${name} page must import '#lib/dataCache'`).toMatch(
				/from\s+['"]#lib\/dataCache['"]/
			);
			for (const helper of helpers) {
				expect(source, `${name} page must use ${helper}`).toMatch(
					new RegExp(`\\b${helper}\\s*\\(`)
				);
			}
			expect(source, `${name} page must not inject raw HTML`).not.toMatch(
				/\{\s*@html\s/
			);
		}

		// The detail page reads its initial cache seed untracked so route changes still refetch.
		expect(detailPageSource).toContain('untrack(');
	});
});
