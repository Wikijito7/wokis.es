import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	clearDataCache,
	hasProjectsCache,
	peekLanguages,
	peekMoreProjects,
	peekProject,
	peekProjects,
	rememberLanguages,
	rememberProject,
	rememberProjects
} from '../dataCache';
import type { Language, Project } from '../types';

const language: Language = { label: 'Kotlin', className: 'kotlin', color: '#A97BFF' };

function makeProject(
	overrides: Partial<Project> & Pick<Project, 'id' | 'slug'>
): Project {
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

describe('dataCache', () => {
	beforeEach(() => {
		clearDataCache();
	});

	afterEach(() => {
		clearDataCache();
	});

	it('starts empty: no projects, languages or cached project details', () => {
		expect(peekProjects()).toEqual([]);
		expect(hasProjectsCache()).toBe(false);
		expect(peekLanguages()).toEqual([]);
		expect(peekProject('x')).toBeNull();
		expect(peekMoreProjects('x')).toEqual([]);
	});

	it('round-trips remembered projects and marks the projects cache as warm', () => {
		const projects = [makeProject({ id: 1, slug: 'a' }), makeProject({ id: 2, slug: 'b' })];

		rememberProjects(projects);

		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual(projects);
	});

	it('treats a remembered empty project list as a warm cache', () => {
		rememberProjects([]);

		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual([]);
	});

	it('round-trips remembered languages', () => {
		const languages: Language[] = [
			language,
			{ label: 'Java', className: 'java', color: null }
		];

		rememberLanguages(languages);

		expect(peekLanguages()).toEqual(languages);
	});

	it('round-trips remembered project details by slug without leaking into other slugs', () => {
		const finance = makeProject({ id: 1, slug: 'project-finance' });
		const bot = makeProject({ id: 2, slug: 'ecibot' });

		rememberProject('project-finance', finance);
		rememberProject('ecibot', bot);

		expect(peekProject('project-finance')).toEqual(finance);
		expect(peekProject('ecibot')).toEqual(bot);
		expect(peekProject('missing')).toBeNull();
	});

	it('peekMoreProjects keeps only visible projects, excludes the current slug and preserves order', () => {
		const projects = [
			makeProject({ id: 1, slug: 'a' }),
			makeProject({ id: 2, slug: 'b' }),
			makeProject({ id: 3, slug: 'hidden', visible: false }),
			makeProject({ id: 4, slug: 'd' }),
			makeProject({ id: 5, slug: 'e' }),
			makeProject({ id: 6, slug: 'f' })
		];
		rememberProjects(projects);

		expect(peekMoreProjects('b').map((project) => project.slug)).toEqual(['a', 'd', 'e']);
	});

	it('peekMoreProjects excludes the current slug even when it comes first', () => {
		const projects = [
			makeProject({ id: 1, slug: 'current' }),
			makeProject({ id: 2, slug: 'next' }),
			makeProject({ id: 3, slug: 'last' })
		];
		rememberProjects(projects);

		expect(peekMoreProjects('current').map((project) => project.slug)).toEqual([
			'next',
			'last'
		]);
	});

	it('peekMoreProjects caps the result at three visible sibling projects', () => {
		const projects = Array.from({ length: 6 }, (_, index) =>
			makeProject({ id: index + 1, slug: `project-${index + 1}` })
		);
		rememberProjects(projects);

		const more = peekMoreProjects('project-1');

		expect(more).toHaveLength(3);
		expect(more.map((project) => project.slug)).toEqual([
			'project-2',
			'project-3',
			'project-4'
		]);
	});

	it('peekProjects returns a shallow copy so callers cannot mutate the cached list', () => {
		const remembered = [
			makeProject({ id: 1, slug: 'a' }),
			makeProject({ id: 2, slug: 'b' })
		];
		rememberProjects(remembered);

		const peeked = peekProjects();
		expect(peeked).toEqual(remembered);
		expect(peeked).not.toBe(remembered);

		peeked.pop();
		peeked.push(makeProject({ id: 3, slug: 'c' }));

		expect(peekProjects()).toEqual(remembered);
		expect(remembered).toHaveLength(2);
		expect(hasProjectsCache()).toBe(true);
	});

	it('peekMoreProjects returns an empty list when only hidden or current projects exist', () => {
		rememberProjects([
			makeProject({ id: 1, slug: 'current' }),
			makeProject({ id: 2, slug: 'hidden', visible: false })
		]);

		expect(peekMoreProjects('current')).toEqual([]);
	});

	it('rememberProjects reconciles remembered project details and drops stale or mismatched keys', () => {
		const a = makeProject({ id: 1, slug: 'a' });
		const b = makeProject({ id: 2, slug: 'b' });

		rememberProjects([a, b]);
		rememberProject('wrong-key', a);

		rememberProjects([a]);

		expect(hasProjectsCache()).toBe(true);
		expect(peekProjects()).toEqual([a]);
		expect(peekProject('a')).toEqual(a);
		expect(peekProject('b')).toBeNull();
		expect(peekProject('wrong-key')).toBeNull();
	});

	it('rememberProjects drops and replaces entries whose key matches another slug', () => {
		const a = makeProject({ id: 1, slug: 'a' });
		const updated = makeProject({ id: 3, slug: 'a', title: 'Updated A' });

		rememberProjects([a]);
		expect(peekProject('a')).toEqual(a);

		rememberProjects([updated]);

		expect(peekProject('a')).toEqual(updated);
		expect(peekProject('a')?.title).toBe('Updated A');
	});

	it('clearDataCache wipes projects, languages and remembered project details', () => {
		rememberProjects([makeProject({ id: 1, slug: 'a' })]);
		rememberLanguages([language]);
		rememberProject('a', makeProject({ id: 1, slug: 'a' }));

		clearDataCache();

		expect(hasProjectsCache()).toBe(false);
		expect(peekProjects()).toEqual([]);
		expect(peekLanguages()).toEqual([]);
		expect(peekProject('a')).toBeNull();
		expect(peekMoreProjects('a')).toEqual([]);
	});
});
