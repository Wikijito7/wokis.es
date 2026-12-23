import { describe, expect, it } from 'vitest';
import { buildProjectPayload, computeReorder, toForm } from '../adminLogic';
import type { ProjectForm } from '../adminLogic';
import type { Project } from '../types';

const baseProject: Project = {
	id: 7,
	slug: 'wokis-network',
	title: 'Wokis',
	featuredTitle: 'Featured Wokis',
	description: [
		{ type: 'text', text: 'A project' },
		{ type: 'link', label: 'Repo', href: 'https://example.com/repo' }
	],
	longDescription: [
		{ type: 'text', text: 'A longer project story' },
		{ type: 'link', label: 'Homepage', href: 'https://example.com/home' }
	],
	image: '/images/wokis.png',
	imageAlt: 'Wokis screenshot',
	gallery: [
		{ image: '/images/gallery-1.png', alt: 'Gallery screenshot one' },
		{ image: '/images/gallery-2.png', alt: 'Gallery screenshot two' }
	],
	year: 2024,
	languages: [
		{ label: 'Kotlin', className: 'kotlin' },
		{ label: 'Sass', className: 'sass' }
	],
	tags: ['kotlin', 'kmp'],
	links: [{ label: 'Docs', href: 'https://example.com/docs' }],
	visible: true,
	featured: false,
	sortOrder: 3
};

function makeForm(overrides: Partial<ProjectForm> = {}): ProjectForm {
	return {
		slug: 'wokis-network',
		title: 'Wokis',
		featuredTitle: 'Featured Wokis',
		description: [{ type: 'text', text: 'A text segment', label: '', href: '' }],
		longDescription: [{ type: 'text', text: 'A long description segment', label: '', href: '' }],
		image: '/images/wokis.png',
		imageAlt: 'Wokis screenshot',
		gallery: [{ image: '/images/gallery-1.png', alt: 'Gallery screenshot one' }],
		year: '2024',
		languages: [{ label: 'Kotlin', className: 'kotlin' }],
		tags: 'kotlin, kmp',
		links: [{ label: 'Docs', href: 'https://example.com/docs' }],
		visible: true,
		featured: false,
		sortOrder: 3,
		...overrides
	};
}

function formWithYear(year: string): ProjectForm {
	return makeForm({ year });
}

function makeProject(id: number, sortOrder: number): Project {
	return {
		...baseProject,
		id,
		title: `Project ${id}`,
		sortOrder
	};
}

function sortUpdates(
	updates: Array<{ id: number; sortOrder: number }>
): Array<{ id: number; sortOrder: number }> {
	return [...updates].sort((a, b) => a.id - b.id);
}

describe('toForm', () => {
	it('round-trips a full project into editable form fields', () => {
		const form = toForm(baseProject);

		expect(form).toEqual({
			slug: 'wokis-network',
			title: 'Wokis',
			featuredTitle: 'Featured Wokis',
			description: [
				{ type: 'text', text: 'A project', label: '', href: '' },
				{ type: 'link', text: '', label: 'Repo', href: 'https://example.com/repo' }
			],
			longDescription: [
				{ type: 'text', text: 'A longer project story', label: '', href: '' },
				{ type: 'link', text: '', label: 'Homepage', href: 'https://example.com/home' }
			],
			image: '/images/wokis.png',
			imageAlt: 'Wokis screenshot',
			gallery: [
				{ image: '/images/gallery-1.png', alt: 'Gallery screenshot one' },
				{ image: '/images/gallery-2.png', alt: 'Gallery screenshot two' }
			],
			year: '2024',
			languages: [
				{ label: 'Kotlin', className: 'kotlin' },
				{ label: 'Sass', className: 'sass' }
			],
			tags: 'kotlin, kmp',
			links: [{ label: 'Docs', href: 'https://example.com/docs' }],
			visible: true,
			featured: false,
			sortOrder: 3
		});
	});

	it('maps a null featuredTitle to an empty string', () => {
		expect(toForm({ ...baseProject, featuredTitle: null }).featuredTitle).toBe('');
	});

	it('maps an undefined featuredTitle to an empty string', () => {
		expect(toForm({ ...baseProject, featuredTitle: undefined }).featuredTitle).toBe('');
	});

	it('keeps an empty featuredTitle as an empty string', () => {
		expect(toForm({ ...baseProject, featuredTitle: '' }).featuredTitle).toBe('');
	});

	it('preserves description segments in order and fills unused segment fields', () => {
		const project: Project = {
			...baseProject,
			description: [
				{ type: 'link', label: 'First', href: 'https://example.com/1' },
				{ type: 'text', text: 'Middle' },
				{ type: 'link', label: 'Last', href: 'https://example.com/3' }
			]
		};

		const form = toForm(project);

		expect(form.description).toEqual([
			{ type: 'link', text: '', label: 'First', href: 'https://example.com/1' },
			{ type: 'text', text: 'Middle', label: '', href: '' },
			{ type: 'link', text: '', label: 'Last', href: 'https://example.com/3' }
		]);
	});

	it('handles an empty description array', () => {
		expect(toForm({ ...baseProject, description: [] }).description).toEqual([]);
	});

	it('clones languages and links so edits to the form do not mutate the project', () => {
		const project: Project = {
			...baseProject,
			languages: [{ label: 'Java', className: 'java' }],
			links: [{ label: 'Site', href: 'https://example.com' }]
		};

		const form = toForm(project);

		expect(form.languages).toEqual(project.languages);
		expect(form.links).toEqual(project.links);
		expect(form.languages[0]).not.toBe(project.languages[0]);
		expect(form.links[0]).not.toBe(project.links[0]);

		form.languages[0].label = 'Changed';
		form.links[0].href = 'https://changed.example.com';

		expect(project.languages[0].label).toBe('Java');
		expect(project.links[0].href).toBe('https://example.com');
	});

	it('carries boolean flags and sortOrder through unchanged', () => {
		const form = toForm({ ...baseProject, visible: false, featured: true, sortOrder: 12 });

		expect(form.visible).toBe(false);
		expect(form.featured).toBe(true);
		expect(form.sortOrder).toBe(12);
	});

	it('maps longDescription segments, clones gallery, stringifies year, and joins tags', () => {
		const project: Project = {
			...baseProject,
			longDescription: [
				{ type: 'link', label: 'First', href: 'https://example.com/1' },
				{ type: 'text', text: 'Story' }
			],
			gallery: [{ image: '/images/one.png', alt: 'One' }],
			year: null,
			tags: ['music', 'discord']
		};

		const form = toForm(project);

		expect(form.longDescription).toEqual([
			{ type: 'link', text: '', label: 'First', href: 'https://example.com/1' },
			{ type: 'text', text: 'Story', label: '', href: '' }
		]);
		expect(form.gallery).toEqual([{ image: '/images/one.png', alt: 'One' }]);
		expect(form.gallery[0]).not.toBe(project.gallery[0]);
		expect(form.year).toBe('');
		expect(form.tags).toBe('music, discord');

		form.gallery[0].alt = 'Changed';

		expect(project.gallery[0].alt).toBe('One');
		expect(toForm({ ...project, year: 2024 }).year).toBe('2024');
		expect(toForm({ ...project, tags: [] }).tags).toBe('');
	});
});

describe('buildProjectPayload', () => {
	it('trims top-level string fields', () => {
		const payload = buildProjectPayload(
			makeForm({
				title: '  Wokis  ',
				featuredTitle: '  Featured Wokis  ',
				image: '  /images/wokis.png  ',
				imageAlt: '  Wokis screenshot  '
			})
		);

		expect(payload.title).toBe('Wokis');
		expect(payload.featuredTitle).toBe('Featured Wokis');
		expect(payload.image).toBe('/images/wokis.png');
		expect(payload.imageAlt).toBe('Wokis screenshot');
	});

	it('turns a blank featuredTitle into null', () => {
		expect(buildProjectPayload(makeForm({ featuredTitle: '' })).featuredTitle).toBeNull();
		expect(buildProjectPayload(makeForm({ featuredTitle: '   ' })).featuredTitle).toBeNull();
		expect(buildProjectPayload(makeForm({ featuredTitle: '\t\n ' })).featuredTitle).toBeNull();
	});

	it('trims segment, language, and link fields', () => {
		const payload = buildProjectPayload(
			makeForm({
				description: [
					{ type: 'text', text: 'A text segment', label: '', href: '' },
					{ type: 'link', text: '', label: '  Repo  ', href: '  https://example.com/repo  ' }
				],
				languages: [{ label: '  Kotlin  ', className: 'kotlin' }],
				links: [{ label: '  Docs  ', href: '  https://example.com/docs  ' }]
			})
		);

		expect(payload.description).toEqual([
			{ type: 'text', text: 'A text segment' },
			{ type: 'link', label: 'Repo', href: 'https://example.com/repo' }
		]);
		expect(payload.languages).toEqual([{ label: 'Kotlin', className: 'kotlin' }]);
		expect(payload.links).toEqual([{ label: 'Docs', href: 'https://example.com/docs' }]);
	});

	it('strips form-only fields from text and link segments', () => {
		const payload = buildProjectPayload(
			makeForm({
				description: [
					{ type: 'text', text: 'Segment', label: 'ignored', href: 'ignored' },
					{ type: 'link', text: 'ignored', label: 'Label', href: 'https://example.com' }
				]
			})
		);

		expect(payload.description).toEqual([
			{ type: 'text', text: 'Segment' },
			{ type: 'link', label: 'Label', href: 'https://example.com' }
		]);
		expect(payload.description[0]).not.toHaveProperty('label');
		expect(payload.description[0]).not.toHaveProperty('href');
		expect(payload.description[1]).not.toHaveProperty('text');
	});

	it('preserves multiple description segments, languages, and links in order', () => {
		const payload = buildProjectPayload(
			makeForm({
				description: [
					{ type: 'text', text: 'One', label: '', href: '' },
					{ type: 'link', text: '', label: 'Two', href: 'https://example.com/2' },
					{ type: 'text', text: 'Three', label: '', href: '' }
				],
				languages: [
					{ label: 'Java', className: 'java' },
					{ label: 'Python', className: 'python' },
					{ label: 'JavaScript', className: 'javascript' }
				],
				links: [
					{ label: 'One', href: 'https://example.com/1' },
					{ label: 'Two', href: 'https://example.com/2' }
				]
			})
		);

		expect(payload.description).toEqual([
			{ type: 'text', text: 'One' },
			{ type: 'link', label: 'Two', href: 'https://example.com/2' },
			{ type: 'text', text: 'Three' }
		]);
		expect(payload.languages).toEqual([
			{ label: 'Java', className: 'java' },
			{ label: 'Python', className: 'python' },
			{ label: 'JavaScript', className: 'javascript' }
		]);
		expect(payload.links).toEqual([
			{ label: 'One', href: 'https://example.com/1' },
			{ label: 'Two', href: 'https://example.com/2' }
		]);
	});

	it('handles empty description, languages, and links arrays', () => {
		const payload = buildProjectPayload(
			makeForm({ description: [], languages: [], links: [] })
		);

		expect(payload.description).toEqual([]);
		expect(payload.languages).toEqual([]);
		expect(payload.links).toEqual([]);
	});

	it('passes boolean flags and sortOrder through as booleans and numbers', () => {
		const hidden = buildProjectPayload(makeForm({ visible: false, featured: true, sortOrder: 5 }));

		expect(hidden.visible).toBe(false);
		expect(hidden.featured).toBe(true);
		expect(hidden.sortOrder).toBe(5);
		expect(typeof hidden.visible).toBe('boolean');
		expect(typeof hidden.featured).toBe('boolean');
		expect(typeof hidden.sortOrder).toBe('number');

		const shown = buildProjectPayload(makeForm({ visible: true, featured: false, sortOrder: 0 }));

		expect(shown.visible).toBe(true);
		expect(shown.featured).toBe(false);
		expect(shown.sortOrder).toBe(0);
	});

	it('falls back to sortOrder 0 for a non-finite sortOrder', () => {
		expect(buildProjectPayload(makeForm({ sortOrder: Number.NaN })).sortOrder).toBe(0);
	});

	it('does not include an id field in the payload', () => {
		const payload = buildProjectPayload(makeForm());

		expect(payload).not.toHaveProperty('id');
		expect(payload).toEqual({
			slug: 'wokis-network',
			title: 'Wokis',
			featuredTitle: 'Featured Wokis',
			description: [{ type: 'text', text: 'A text segment' }],
			longDescription: [{ type: 'text', text: 'A long description segment' }],
			image: '/images/wokis.png',
			imageAlt: 'Wokis screenshot',
			gallery: [{ image: '/images/gallery-1.png', alt: 'Gallery screenshot one' }],
			year: 2024,
			languages: [{ label: 'Kotlin', className: 'kotlin' }],
			tags: ['kotlin', 'kmp'],
			links: [{ label: 'Docs', href: 'https://example.com/docs' }],
			visible: true,
			featured: false,
			sortOrder: 3
		});
	});

	it('trims the slug and splits, trims, drops blanks, and dedupes tags', () => {
		const payload = buildProjectPayload(
			makeForm({
				slug: '  wokis-network  ',
				tags: '  kotlin , kmp,, kotlin ,  ,  compose  '
			})
		);

		expect(payload.slug).toBe('wokis-network');
		expect(payload.tags).toEqual(['kotlin', 'kmp', 'compose']);
	});

	it('parses year to a number within 1900..2100, throws for invalid entries, and returns null for blanks', () => {
		expect(buildProjectPayload(formWithYear('2024')).year).toBe(2024);
		expect(buildProjectPayload(formWithYear('  1999  ')).year).toBe(1999);
		expect(buildProjectPayload(formWithYear('1900')).year).toBe(1900);
		expect(buildProjectPayload(formWithYear('2100')).year).toBe(2100);

		expect(buildProjectPayload(formWithYear('')).year).toBeNull();
		expect(buildProjectPayload(formWithYear('   ')).year).toBeNull();

		expect(() => buildProjectPayload(formWithYear('1899'))).toThrow(
			'Year must be a number between 1900 and 2100.'
		);
		for (const invalid of ['abc', '999', '2101', '2024.5', '1800', 'not-a-year']) {
			expect(() => buildProjectPayload(formWithYear(invalid))).toThrow(
				'Year must be a number between 1900 and 2100.'
			);
		}
	});

	it('trims gallery images, drops blank images, and builds longDescription with the same segment rules', () => {
		const payload = buildProjectPayload(
			makeForm({
				longDescription: [
					{ type: 'text', text: '  Kept text  ', label: 'ignored', href: 'ignored' },
					{ type: 'text', text: '   ', label: '', href: '' },
					{ type: 'link', text: 'ignored', label: '  Story link  ', href: '  https://example.com/story  ' }
				],
				gallery: [
					{ image: '  /images/gallery-1.png  ', alt: '  First alt  ' },
					{ image: '   ', alt: 'Dropped alt' },
					{ image: '/images/gallery-2.png', alt: '  Second alt  ' }
				]
			})
		);

		expect(payload.longDescription).toEqual([
			{ type: 'text', text: '  Kept text  ' },
			{ type: 'link', label: 'Story link', href: 'https://example.com/story' }
		]);
		expect(payload.longDescription[0]).not.toHaveProperty('label');
		expect(payload.longDescription[0]).not.toHaveProperty('href');
		expect(payload.longDescription[1]).not.toHaveProperty('text');
		expect(payload.gallery).toEqual([
			{ image: '/images/gallery-1.png', alt: 'First alt' },
			{ image: '/images/gallery-2.png', alt: 'Second alt' }
		]);

		expect(() =>
			buildProjectPayload(
				makeForm({
					longDescription: [{ type: 'link', text: '', label: '  ', href: 'https://example.com' }]
				})
			)
		).toThrow('Every description link segment needs a label and an href.');
		expect(() =>
			buildProjectPayload(
				makeForm({
					longDescription: [{ type: 'link', text: '', label: 'Label', href: '   ' }]
				})
			)
		).toThrow('Every description link segment needs a label and an href.');
	});
});

describe('computeReorder', () => {
	const projects: Project[] = [makeProject(1, 0), makeProject(2, 1), makeProject(3, 2)];

	it('moves a middle project up and returns only changed entries', () => {
		const updates = computeReorder(projects, 2, 'up');

		expect(sortUpdates(updates)).toEqual([
			{ id: 1, sortOrder: 1 },
			{ id: 2, sortOrder: 0 }
		]);
	});

	it('moves a middle project down and returns only changed entries', () => {
		const updates = computeReorder(projects, 2, 'down');

		expect(sortUpdates(updates)).toEqual([
			{ id: 2, sortOrder: 2 },
			{ id: 3, sortOrder: 1 }
		]);
	});

	it('moves the first project down', () => {
		const updates = computeReorder(projects, 1, 'down');

		expect(sortUpdates(updates)).toEqual([
			{ id: 1, sortOrder: 1 },
			{ id: 2, sortOrder: 0 }
		]);
	});

	it('moves the last project up', () => {
		const updates = computeReorder(projects, 3, 'up');

		expect(sortUpdates(updates)).toEqual([
			{ id: 2, sortOrder: 2 },
			{ id: 3, sortOrder: 1 }
		]);
	});

	it('is a no-op when moving the first project up', () => {
		expect(computeReorder(projects, 1, 'up')).toEqual([]);
	});

	it('is a no-op when moving the last project down', () => {
		expect(computeReorder(projects, 3, 'down')).toEqual([]);
	});

	it('is a no-op for an unknown project id', () => {
		expect(computeReorder(projects, 999, 'up')).toEqual([]);
		expect(computeReorder(projects, 999, 'down')).toEqual([]);
	});

	it('returns an empty array for an empty list', () => {
		expect(computeReorder([], 1, 'up')).toEqual([]);
		expect(computeReorder([], 1, 'down')).toEqual([]);
	});

	it('returns an empty array for a single-element list', () => {
		const single = [makeProject(1, 0)];

		expect(computeReorder(single, 1, 'up')).toEqual([]);
		expect(computeReorder(single, 1, 'down')).toEqual([]);
	});

	it('sorts by sortOrder before moving regardless of input order', () => {
		const shuffled = [makeProject(3, 2), makeProject(1, 0), makeProject(2, 1)];

		const updates = computeReorder(shuffled, 2, 'up');

		expect(sortUpdates(updates)).toEqual([
			{ id: 1, sortOrder: 1 },
			{ id: 2, sortOrder: 0 }
		]);
	});

	it('reassigns contiguous sort orders from 0 when existing values are non-contiguous', () => {
		const gapped = [makeProject(1, 10), makeProject(2, 20), makeProject(3, 30)];

		const updates = computeReorder(gapped, 3, 'up');

		expect(sortUpdates(updates)).toEqual([
			{ id: 1, sortOrder: 0 },
			{ id: 2, sortOrder: 2 },
			{ id: 3, sortOrder: 1 }
		]);
	});

	it('does not mutate the input projects array', () => {
		const snapshot = projects.map((project) => ({ id: project.id, sortOrder: project.sortOrder }));
		const originalOrder = [...projects];

		computeReorder(projects, 2, 'up');

		expect(projects.map((project) => ({ id: project.id, sortOrder: project.sortOrder }))).toEqual(
			snapshot
		);
		expect(projects.map((project) => project.id)).toEqual(originalOrder.map((project) => project.id));
	});
});
