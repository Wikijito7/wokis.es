import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProjectList from '../ProjectList.svelte';
import type { Project } from '#lib/types';

function makeProject(overrides: Partial<Project> = {}): Project {
	return {
		id: 1,
		slug: 'wokis-network',
		title: 'Wokis Network',
		featuredTitle: 'Featured Wokis Network',
		description: [{ type: 'text', text: 'A personal network.' }],
		longDescription: [{ type: 'text', text: 'A longer description of the network.' }],
		image: '/images/wokis.png',
		imageAlt: 'Wokis Network logo',
		gallery: [{ image: '/images/wokis-2.png', alt: 'Wokis Network screenshot' }],
		year: 2024,
		languages: [
			{ label: 'Kotlin', className: 'kotlin' },
			{ label: 'Java', className: 'java' }
		],
		tags: ['network', 'kotlin'],
		links: [{ label: 'Website', href: 'https://wokis.es' }],
		visible: true,
		featured: true,
		sortOrder: 1,
		...overrides
	};
}

function makeProjects(): Project[] {
	return [
		makeProject({
			id: 1,
			slug: 'wokis-network',
			title: 'Wokis Network',
			visible: true,
			featured: true,
			sortOrder: 1,
			tags: ['network', 'kotlin']
		}),
		makeProject({
			id: 2,
			slug: 'ecibot',
			title: 'ECIBot',
			visible: false,
			featured: false,
			sortOrder: 2,
			image: '/images/ecibot.png',
			imageAlt: 'ECIBot logo',
			languages: [{ label: 'Python', className: 'python' }],
			tags: ['discord', 'bot']
		}),
		makeProject({
			id: 3,
			slug: 'project-alpha',
			title: 'Project Alpha',
			visible: true,
			featured: false,
			sortOrder: 3,
			image: '/images/alpha.png',
			imageAlt: 'Project Alpha logo',
			languages: [
				{ label: 'JavaScript', className: 'javascript' },
				{ label: 'Sass', className: 'sass' }
			],
			tags: ['minecraft', 'server']
		})
	];
}

function renderList(projects = makeProjects()) {
	const onReorder = vi.fn();
	const onToggle = vi.fn();
	const onDelete = vi.fn();
	const onCreate = vi.fn();
	const result = render(ProjectList, {
		props: { projects, onReorder, onToggle, onDelete, onCreate }
	});
	return { ...result, projects, onReorder, onToggle, onDelete, onCreate };
}

function cards(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll<HTMLElement>('.admin-project'));
}

function cardTitles(container: HTMLElement): string[] {
	return cards(container).map(
		(card) => card.querySelector('h3')?.textContent?.trim() ?? ''
	);
}

afterEach(() => {
	cleanup();
});

describe('ProjectList', () => {
	it('renders the Projects heading and one card per project with badges, language dots, and previews', () => {
		const { container } = renderList();

		expect(container.querySelector('h2')?.textContent?.trim()).toBe('Projects');
		expect(cards(container)).toHaveLength(3);
		expect(cardTitles(container)).toEqual(['Wokis Network', 'ECIBot', 'Project Alpha']);

		const first = cards(container)[0];
		const badges = Array.from(first.querySelectorAll('.admin-badge')).map((b) =>
			b.textContent?.trim()
		);
		expect(badges).toEqual(['Visible', 'Featured']);

		const second = cards(container)[1];
		const secondBadges = Array.from(second.querySelectorAll('.admin-badge')).map((b) =>
			b.textContent?.trim()
		);
		expect(secondBadges).toEqual(['Hidden', 'Not featured']);

		const firstDots = Array.from(first.querySelectorAll('.admin-lang .circle'));
		expect(firstDots).toHaveLength(2);
		expect(firstDots[0].classList.contains('circle')).toBe(true);
		expect(firstDots[0].classList.contains('kotlin')).toBe(true);
		expect(firstDots[1].classList.contains('java')).toBe(true);

		const secondDots = second.querySelectorAll('.admin-lang .circle');
		expect(secondDots).toHaveLength(1);
		expect(secondDots[0].classList.contains('python')).toBe(true);

		const preview = first.querySelector<HTMLImageElement>('img.admin-preview');
		expect(preview).not.toBeNull();
		expect(preview?.getAttribute('src')).toBe('/images/wokis.png');
	});

	it('renders no admin-meta metadata lines on project cards', () => {
		const { container } = renderList();

		expect(container.querySelectorAll('.admin-meta')).toHaveLength(0);
		for (const card of cards(container)) {
			expect(card.textContent).not.toContain('sortOrder');
			expect(card.textContent).not.toContain('/projects/');
		}
	});

	it('disables Move up on the first card and Move down on the last card', () => {
		const { container } = renderList();
		const projectCards = cards(container);

		const moveUpButtons = projectCards.map(
			(card) =>
				Array.from(card.querySelectorAll('button')).find(
					(b) => b.textContent?.trim() === 'Move up'
				) as HTMLButtonElement
		);
		const moveDownButtons = projectCards.map(
			(card) =>
				Array.from(card.querySelectorAll('button')).find(
					(b) => b.textContent?.trim() === 'Move down'
				) as HTMLButtonElement
		);

		expect(moveUpButtons[0].disabled).toBe(true);
		expect(moveUpButtons[1].disabled).toBe(false);
		expect(moveUpButtons[2].disabled).toBe(false);

		expect(moveDownButtons[0].disabled).toBe(false);
		expect(moveDownButtons[1].disabled).toBe(false);
		expect(moveDownButtons[2].disabled).toBe(true);
	});

	it('narrows cards when searching by title, slug, or tag', async () => {
		const { container } = renderList();
		const input = container.querySelector<HTMLInputElement>('.admin-search');
		expect(input).not.toBeNull();

		await fireEvent.input(input!, { target: { value: 'ECIBot' } });
		expect(cardTitles(container)).toEqual(['ECIBot']);

		await fireEvent.input(input!, { target: { value: 'project-alpha' } });
		expect(cardTitles(container)).toEqual(['Project Alpha']);

		await fireEvent.input(input!, { target: { value: 'minecraft' } });
		expect(cardTitles(container)).toEqual(['Project Alpha']);

		await fireEvent.input(input!, { target: { value: 'wokis' } });
		expect(cardTitles(container)).toEqual(['Wokis Network']);

		await fireEvent.input(input!, { target: { value: 'no-such-project' } });
		expect(cards(container)).toHaveLength(0);
		expect(container.textContent).toContain('No projects match your filters.');
		expect(container.textContent).not.toContain('No projects yet.');

		await fireEvent.input(input!, { target: { value: '' } });
		expect(cardTitles(container)).toEqual(['Wokis Network', 'ECIBot', 'Project Alpha']);
	});

	it('narrows cards with the featured and hidden filters', async () => {
		const { container } = renderList();
		const select = container.querySelector<HTMLSelectElement>('.admin-filters');
		expect(select).not.toBeNull();

		await fireEvent.change(select!, { target: { value: 'featured' } });
		expect(cardTitles(container)).toEqual(['Wokis Network']);

		await fireEvent.change(select!, { target: { value: 'hidden' } });
		expect(cardTitles(container)).toEqual(['ECIBot']);

		await fireEvent.change(select!, { target: { value: 'visible' } });
		expect(cardTitles(container)).toEqual(['Wokis Network', 'Project Alpha']);

		await fireEvent.change(select!, { target: { value: 'all' } });
		expect(cardTitles(container)).toEqual(['Wokis Network', 'ECIBot', 'Project Alpha']);
	});

	it('calls onCreate when clicking New project', async () => {
		const { container, onCreate } = renderList();

		const button = screen.getByRole('button', { name: 'New project' });
		await fireEvent.click(button);

		expect(onCreate).toHaveBeenCalledTimes(1);
		expect(container.querySelectorAll('.admin-project')).toHaveLength(3);
	});

	it('calls onToggle with the project and correct field for Hide/Show and Feature/Unfeature', async () => {
		const { container, projects, onToggle } = renderList();
		const projectCards = cards(container);

		const firstButtons = Array.from(
			projectCards[0].querySelectorAll('button')
		) as HTMLButtonElement[];
		const hide = firstButtons.find((b) => b.textContent?.trim() === 'Hide');
		const unfeature = firstButtons.find((b) => b.textContent?.trim() === 'Unfeature');
		expect(hide).toBeDefined();
		expect(unfeature).toBeDefined();

		await fireEvent.click(hide!);
		expect(onToggle).toHaveBeenLastCalledWith(projects[0], 'visible');

		await fireEvent.click(unfeature!);
		expect(onToggle).toHaveBeenLastCalledWith(projects[0], 'featured');

		const secondButtons = Array.from(
			projectCards[1].querySelectorAll('button')
		) as HTMLButtonElement[];
		const show = secondButtons.find((b) => b.textContent?.trim() === 'Show');
		const feature = secondButtons.find((b) => b.textContent?.trim() === 'Feature');
		expect(show).toBeDefined();
		expect(feature).toBeDefined();

		await fireEvent.click(show!);
		expect(onToggle).toHaveBeenLastCalledWith(projects[1], 'visible');

		await fireEvent.click(feature!);
		expect(onToggle).toHaveBeenLastCalledWith(projects[1], 'featured');

		expect(onToggle).toHaveBeenCalledTimes(4);
	});

	it('calls onReorder with the project id and direction', async () => {
		const { container, onReorder } = renderList();
		const projectCards = cards(container);

		const downFirst = Array.from(projectCards[0].querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'Move down'
		) as HTMLButtonElement;
		await fireEvent.click(downFirst);
		expect(onReorder).toHaveBeenLastCalledWith(1, 'down');

		const upSecond = Array.from(projectCards[1].querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'Move up'
		) as HTMLButtonElement;
		await fireEvent.click(upSecond);
		expect(onReorder).toHaveBeenLastCalledWith(2, 'up');

		expect(onReorder).toHaveBeenCalledTimes(2);
	});

	it('requires Delete then Confirm delete to call onDelete, and Cancel does not delete', async () => {
		const { container, projects, onDelete } = renderList();

		const firstDeleteButton = () =>
			Array.from(cards(container)[0].querySelectorAll('button')).find(
				(b) => b.textContent?.trim() === 'Delete'
			) as HTMLButtonElement | undefined;
		const confirmButton = () =>
			Array.from(cards(container)[0].querySelectorAll('button')).find(
				(b) => b.textContent?.trim() === 'Confirm delete'
			) as HTMLButtonElement | undefined;
		const cancelButton = () =>
			Array.from(cards(container)[0].querySelectorAll('button')).find(
				(b) => b.textContent?.trim() === 'Cancel'
			) as HTMLButtonElement | undefined;

		await fireEvent.click(firstDeleteButton()!);
		expect(confirmButton()).toBeDefined();
		expect(cancelButton()).toBeDefined();
		expect(onDelete).not.toHaveBeenCalled();

		await fireEvent.click(cancelButton()!);
		expect(onDelete).not.toHaveBeenCalled();
		expect(confirmButton()).toBeUndefined();
		expect(firstDeleteButton()).toBeDefined();

		await fireEvent.click(firstDeleteButton()!);
		await fireEvent.click(confirmButton()!);
		expect(onDelete).toHaveBeenCalledTimes(1);
		expect(onDelete).toHaveBeenCalledWith(projects[0]);
		expect(confirmButton()).toBeUndefined();
	});

	it('shows Featured for featured projects and Not featured for unfeatured projects', () => {
		const { container } = renderList();
		const projectCards = cards(container);

		const firstBadges = Array.from(projectCards[0].querySelectorAll('.admin-badge'));
		const firstFeaturedBadge = firstBadges[1];
		expect(firstFeaturedBadge.textContent?.trim()).toBe('Featured');
		expect(firstFeaturedBadge.classList.contains('admin-badge--on')).toBe(true);

		const secondBadges = Array.from(projectCards[1].querySelectorAll('.admin-badge'));
		const secondFeaturedBadge = secondBadges[1];
		expect(secondFeaturedBadge.textContent?.trim()).toBe('Not featured');
		expect(secondFeaturedBadge.classList.contains('admin-badge--off')).toBe(true);

		const thirdBadges = Array.from(projectCards[2].querySelectorAll('.admin-badge'));
		const thirdFeaturedBadge = thirdBadges[1];
		expect(thirdFeaturedBadge.textContent?.trim()).toBe('Not featured');
		expect(thirdFeaturedBadge.classList.contains('admin-badge--off')).toBe(true);
	});

	it('links Edit to /admin/projects/<id>', () => {
		const { container } = renderList();
		const projectCards = cards(container);

		projectCards.forEach((card, index) => {
			const edit = Array.from(card.querySelectorAll<HTMLAnchorElement>('a')).find(
				(a) => a.textContent?.trim() === 'Edit'
			);
			expect(edit).toBeDefined();
			expect(edit?.getAttribute('href')).toBe(`/admin/projects/${index + 1}`);
		});
	});
});
