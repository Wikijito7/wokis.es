import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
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
		sections: [
			{ type: 'heading', text: 'Overview' },
			{
				type: 'paragraph',
				segments: [{ type: 'text', text: 'A personal network.' }]
			}
		],
		year: 2024,
		languages: [
			{ label: 'Kotlin', className: 'kotlin' },
			{ label: 'Java', className: 'java' }
		],
		tags: ['network', 'kotlin'],
		links: [{ label: 'Website', href: 'https://wokis.es' }],
		visible: true,
		featured: true,
		sortOrder: 0,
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
			sortOrder: 0,
			tags: ['network', 'kotlin']
		}),
		makeProject({
			id: 2,
			slug: 'ecibot',
			title: 'ECIBot',
			visible: false,
			featured: false,
			sortOrder: 1,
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
			sortOrder: 2,
			image: '',
			imageAlt: '',
			languages: [
				{ label: 'JavaScript', className: 'javascript' },
				{ label: 'Sass', className: 'sass' }
			],
			tags: ['minecraft', 'server']
		})
	];
}

function renderList(projects: Project[] = makeProjects()) {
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
		(card) => card.querySelector('.admin-project-title')?.textContent?.trim() ?? ''
	);
}

function filterTrigger(container: HTMLElement): HTMLButtonElement {
	const trigger = container.querySelector<HTMLButtonElement>('.admin-filter-trigger');
	if (!trigger) throw new Error('filter trigger not found');
	return trigger;
}

async function openFilterPanel(container: HTMLElement): Promise<HTMLElement> {
	const existing = container.querySelector<HTMLElement>('.admin-filter-panel');
	if (existing) return existing;
	await fireEvent.click(filterTrigger(container));
	const panel = container.querySelector<HTMLElement>('.admin-filter-panel');
	if (!panel) throw new Error('filter panel not found');
	return panel;
}

async function filterButton(container: HTMLElement, label: string): Promise<HTMLButtonElement> {
	const panel = await openFilterPanel(container);
	const group = panel.querySelector<HTMLElement>('.admin-segmented') ?? panel;
	return within(group).getByRole('button', { name: label }) as HTMLButtonElement;
}

afterEach(() => {
	cleanup();
});

describe('ProjectList', () => {
	it('renders the Projects heading and one card per project with titles', () => {
		const { container } = renderList();

		expect(container.querySelector('h2')?.textContent?.trim()).toBe('Projects');
		expect(cards(container)).toHaveLength(3);
		expect(cardTitles(container)).toEqual(['Wokis Network', 'ECIBot', 'Project Alpha']);
	});

	it('renders status icons with aria labels for visibility and featured state', () => {
		const { container } = renderList();
		const projectCards = cards(container);

		const firstVisible = within(projectCards[0]).getByLabelText('Visible');
		expect(firstVisible.classList.contains('status-eye')).toBe(true);
		expect(firstVisible.classList.contains('status-eye-slash')).toBe(false);

		const firstFeatured = within(projectCards[0]).getByLabelText('Featured');
		expect(firstFeatured.classList.contains('status-star-solid')).toBe(true);
		expect(firstFeatured.classList.contains('status-star-regular')).toBe(false);

		const secondHidden = within(projectCards[1]).getByLabelText('Hidden');
		expect(secondHidden.classList.contains('status-eye-slash')).toBe(true);
		expect(secondHidden.classList.contains('status-eye')).toBe(false);

		const secondFeatured = within(projectCards[1]).getByLabelText('Not featured');
		expect(secondFeatured.classList.contains('status-star-regular')).toBe(true);
		expect(secondFeatured.classList.contains('status-star-solid')).toBe(false);
	});

	it('updates status icon classes and labels reactively when projects props change with the same ids', async () => {
		const { container, projects, rerender } = renderList();
		const firstCard = cards(container)[0];

		const forbiddenFaClasses = ['fas', 'far', 'fab', 'fa-eye', 'fa-eye-slash', 'fa-star'];
		const assertNoFaClasses = (card: HTMLElement) => {
			const statusSvgs = Array.from(card.querySelectorAll<SVGElement>('.admin-status svg'));
			expect(statusSvgs.length).toBeGreaterThanOrEqual(2);
			for (const svg of statusSvgs) {
				for (const className of forbiddenFaClasses) {
					expect(svg.classList.contains(className)).toBe(false);
				}
			}
		};

		const assertStatus = (card: HTMLElement, visible: boolean, featured: boolean) => {
			const eye = within(card).getByLabelText(visible ? 'Visible' : 'Hidden');
			expect(eye.tagName.toLowerCase()).toBe('svg');
			expect(eye.getAttribute('fill')).toBe('currentColor');
			expect(eye.closest('.admin-status-icon')).not.toBeNull();
			// FA 5's all.min.js targets `.fas:not([data-fa-i2svg])` (built from style prefixes), so any
			// FA style class on this inline SVG would let FA replace/mutate the node and break Svelte's
			// reactive updates; non-FA classes plus this marker keep FA away (browser-verified).
			expect(eye.hasAttribute('data-fa-i2svg')).toBe(true);
			expect(eye.getAttribute('role')).not.toBe('img');
			expect(eye.classList.contains('status-eye')).toBe(visible);
			expect(eye.classList.contains('status-eye-slash')).toBe(!visible);

			const star = within(card).getByLabelText(featured ? 'Featured' : 'Not featured');
			expect(star.tagName.toLowerCase()).toBe('svg');
			expect(star.getAttribute('fill')).toBe('currentColor');
			expect(star.closest('.admin-status-icon')).not.toBeNull();
			// Same FA guard as the eye icon: keep FA from matching/mutating the inline SVG.
			expect(star.hasAttribute('data-fa-i2svg')).toBe(true);
			expect(star.getAttribute('role')).not.toBe('img');
			expect(star.classList.contains('status-star-solid')).toBe(featured);
			expect(star.classList.contains('status-star-regular')).toBe(!featured);

			// This is the actual browser fix: FA 5.13.0 builds its selector from style prefixes
			// (fas/far/fab/...), so non-FA classes on these status SVGs can never match.
			assertNoFaClasses(card);

			// Status icons must remain inline SVG: a regression to Font Awesome <i> elements
			// breaks reactive class updates once the CDN replaces them with detached SVG nodes.
			expect(card.querySelector('i.fa-eye, i.fa-eye-slash, i.fa-star')).toBeNull();
		};

		// Initial fixture: first project is visible + featured, second is hidden + not featured.
		assertStatus(firstCard, true, true);
		assertStatus(cards(container)[1], false, false);
		expect(container.querySelectorAll('i.fa-eye, i.fa-eye-slash, i.fa-star')).toHaveLength(0);

		const flipped = projects.map((project) => ({
			...project,
			visible: !project.visible,
			featured: !project.featured
		}));
		await rerender({ projects: flipped });

		// Same ids keep the keyed card DOM nodes, while classes and labels follow the new props.
		expect(cards(container)[0]).toBe(firstCard);
		assertStatus(firstCard, false, false);
		assertStatus(cards(container)[1], true, true);
		expect(container.querySelectorAll('i.fa-eye, i.fa-eye-slash, i.fa-star')).toHaveLength(0);

		await rerender({ projects });
		assertStatus(firstCard, true, true);
		assertStatus(cards(container)[1], false, false);
	});

	it('renders the preview image only when project.image exists and language dots', () => {
		const { container } = renderList();
		const projectCards = cards(container);

		const firstPreview = projectCards[0].querySelector<HTMLImageElement>('img.admin-preview');
		expect(firstPreview).not.toBeNull();
		expect(firstPreview?.getAttribute('src')).toBe('/images/wokis.png');
		expect(firstPreview?.getAttribute('alt')).toBe('Wokis Network logo');
		expect(firstPreview?.getAttribute('draggable')).toBe('false');

		expect(projectCards[2].querySelector('img.admin-preview')).toBeNull();

		const firstDots = Array.from(
			projectCards[0].querySelectorAll('.admin-lang .circle')
		);
		expect(firstDots).toHaveLength(2);
		expect(firstDots[0].classList.contains('kotlin')).toBe(true);
		expect(firstDots[1].classList.contains('java')).toBe(true);

		const secondDots = Array.from(
			projectCards[1].querySelectorAll('.admin-lang .circle')
		);
		expect(secondDots).toHaveLength(1);
		expect(secondDots[0].classList.contains('python')).toBe(true);
	});

	it('does not render admin-meta, admin-badge, move buttons, or a native select', () => {
		const { container } = renderList();

		expect(container.querySelectorAll('.admin-meta')).toHaveLength(0);
		expect(container.querySelectorAll('.admin-badge')).toHaveLength(0);
		expect(container.querySelector('select')).toBeNull();
		for (const card of cards(container)) {
			expect(card.textContent).not.toContain('Move up');
			expect(card.textContent).not.toContain('Move down');
			expect(card.textContent).not.toContain('sortOrder');
		}
	});

	it('renders segmented filter buttons with aria-pressed and active class state', async () => {
		const { container } = renderList();
		const trigger = filterTrigger(container);
		expect(trigger.getAttribute('aria-haspopup')).toBe('true');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(trigger.getAttribute('aria-pressed')).toBe('false');
		const icon = trigger.querySelector('i.fa-filter');
		expect(icon?.getAttribute('aria-hidden')).toBe('true');

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');

		const group = container.querySelector<HTMLElement>('.admin-filter-panel.admin-segmented');
		expect(group).not.toBeNull();
		expect(group?.getAttribute('role')).toBe('group');
		expect(group?.getAttribute('aria-label')).toBe('Filter projects');

		const labels = within(group as HTMLElement)
			.getAllByRole('button')
			.map((button) => button.textContent?.trim());
		expect(labels).toEqual(['All', 'Visible', 'Hidden', 'Featured']);

		const all = await filterButton(container, 'All');
		const featured = await filterButton(container, 'Featured');
		expect(all.getAttribute('aria-pressed')).toBe('true');
		expect(all.classList.contains('admin-segmented-active')).toBe(true);
		expect(featured.getAttribute('aria-pressed')).toBe('false');
		expect(featured.classList.contains('admin-segmented-active')).toBe(false);

		await fireEvent.click(featured);
		expect(container.querySelector('.admin-filter-panel')).toBeNull();
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(trigger.getAttribute('aria-pressed')).toBe('true');

		const reopenedFeatured = await filterButton(container, 'Featured');
		const reopenedAll = await filterButton(container, 'All');
		expect(reopenedFeatured.getAttribute('aria-pressed')).toBe('true');
		expect(reopenedFeatured.classList.contains('admin-segmented-active')).toBe(true);
		expect(reopenedAll.getAttribute('aria-pressed')).toBe('false');
		expect(reopenedAll.classList.contains('admin-segmented-active')).toBe(false);
	});

	it('narrows cards when searching by title, slug, or tag and shows the filtered empty message', async () => {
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

	it('narrows cards with the visible, hidden, and featured segmented filters', async () => {
		const { container } = renderList();

		await fireEvent.click(await filterButton(container, 'Featured'));
		expect(cardTitles(container)).toEqual(['Wokis Network']);

		await fireEvent.click(await filterButton(container, 'Hidden'));
		expect(cardTitles(container)).toEqual(['ECIBot']);

		await fireEvent.click(await filterButton(container, 'Visible'));
		expect(cardTitles(container)).toEqual(['Wokis Network', 'Project Alpha']);

		await fireEvent.click(await filterButton(container, 'All'));
		expect(cardTitles(container)).toEqual(['Wokis Network', 'ECIBot', 'Project Alpha']);
	});

	it('opens and closes the filter panel with aria-expanded, Escape, outside click, and trigger toggle', async () => {
		const { container } = renderList();
		const trigger = filterTrigger(container);

		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(container.querySelector('.admin-filter-panel')).toBeNull();

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		const panel = container.querySelector<HTMLElement>('.admin-filter-panel');
		expect(panel).not.toBeNull();

		// Clicking inside the panel does not close it via bubbling to the window.
		await fireEvent.click(panel!);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(container.querySelector('.admin-filter-panel')).not.toBeNull();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(container.querySelector('.admin-filter-panel')).toBeNull();

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		await fireEvent.click(document.body);
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(container.querySelector('.admin-filter-panel')).toBeNull();

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(container.querySelector('.admin-filter-panel')).toBeNull();
	});

	it('applies a filter option, closes the panel, and reflects aria-pressed on options and trigger', async () => {
		const { container } = renderList();
		const trigger = filterTrigger(container);

		await fireEvent.click(trigger);
		const panel = container.querySelector<HTMLElement>('.admin-filter-panel');
		expect(panel).not.toBeNull();
		const hidden = within(panel as HTMLElement).getByRole('button', {
			name: 'Hidden'
		}) as HTMLButtonElement;
		expect(hidden.getAttribute('aria-pressed')).toBe('false');

		await fireEvent.click(hidden);
		expect(container.querySelector('.admin-filter-panel')).toBeNull();
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(trigger.getAttribute('aria-pressed')).toBe('true');
		expect(cardTitles(container)).toEqual(['ECIBot']);

		await fireEvent.click(trigger);
		const reopened = container.querySelector<HTMLElement>('.admin-filter-panel');
		expect(reopened).not.toBeNull();
		const hiddenAgain = within(reopened as HTMLElement).getByRole('button', {
			name: 'Hidden'
		}) as HTMLButtonElement;
		const allAgain = within(reopened as HTMLElement).getByRole('button', {
			name: 'All'
		}) as HTMLButtonElement;
		expect(hiddenAgain.getAttribute('aria-pressed')).toBe('true');
		expect(hiddenAgain.classList.contains('admin-segmented-active')).toBe(true);
		expect(allAgain.getAttribute('aria-pressed')).toBe('false');
		expect(allAgain.classList.contains('admin-segmented-active')).toBe(false);
	});

	it('renders the empty state when there are no projects', () => {
		const { container } = renderList([]);

		expect(cards(container)).toHaveLength(0);
		expect(container.textContent).toContain('No projects yet.');
		expect(container.textContent).not.toContain('No projects match your filters.');
	});

	it('calls onCreate when clicking New project, which is the last toolbar action', async () => {
		const { container, onCreate } = renderList();

		const toolbarButtons = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.admin-toolbar button')
		);
		expect(toolbarButtons[toolbarButtons.length - 1].textContent?.trim()).toBe('New project');

		await fireEvent.click(filterTrigger(container));
		const openToolbarButtons = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.admin-toolbar button')
		);
		expect(openToolbarButtons[openToolbarButtons.length - 1].textContent?.trim()).toBe('New project');
		expect(container.querySelector('.admin-filter-panel')).not.toBeNull();

		await fireEvent.click(screen.getByRole('button', { name: 'New project' }));
		expect(onCreate).toHaveBeenCalledTimes(1);
		expect(cards(container)).toHaveLength(3);
	});

	it('opens the kebab menu with aria-expanded and closes it on Escape or outside click', async () => {
		const { container } = renderList();
		const firstCard = cards(container)[0];
		const kebab = within(firstCard).getByRole('button', { name: 'Project actions' });

		expect(kebab.getAttribute('aria-haspopup')).toBe('menu');
		expect(kebab.getAttribute('aria-expanded')).toBe('false');
		expect(within(firstCard).queryByRole('menu')).toBeNull();

		await fireEvent.click(kebab);
		expect(kebab.getAttribute('aria-expanded')).toBe('true');
		expect(within(firstCard).getByRole('menu')).not.toBeNull();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(kebab.getAttribute('aria-expanded')).toBe('false');
		expect(within(firstCard).queryByRole('menu')).toBeNull();

		await fireEvent.click(kebab);
		expect(within(firstCard).getByRole('menu')).not.toBeNull();

		await fireEvent.click(document.body);
		expect(kebab.getAttribute('aria-expanded')).toBe('false');
		expect(within(firstCard).queryByRole('menu')).toBeNull();
	});

	it('menu items call onToggle with the project and correct field', async () => {
		const { container, projects, onToggle } = renderList();
		const projectCards = cards(container);

		const openMenu = async (card: HTMLElement) => {
			await fireEvent.click(within(card).getByRole('button', { name: 'Project actions' }));
			return within(card).getByRole('menu');
		};

		let menu = await openMenu(projectCards[0]);
		await fireEvent.click(within(menu).getByRole('menuitem', { name: 'Hide' }));
		expect(onToggle).toHaveBeenLastCalledWith(projects[0], 'visible');

		menu = await openMenu(projectCards[0]);
		await fireEvent.click(within(menu).getByRole('menuitem', { name: 'Unfeature' }));
		expect(onToggle).toHaveBeenLastCalledWith(projects[0], 'featured');

		menu = await openMenu(projectCards[1]);
		await fireEvent.click(within(menu).getByRole('menuitem', { name: 'Show' }));
		expect(onToggle).toHaveBeenLastCalledWith(projects[1], 'visible');

		menu = await openMenu(projectCards[1]);
		await fireEvent.click(within(menu).getByRole('menuitem', { name: 'Feature' }));
		expect(onToggle).toHaveBeenLastCalledWith(projects[1], 'featured');

		expect(onToggle).toHaveBeenCalledTimes(4);
	});

	it('links Edit to /admin/projects/<id> inside each menu', async () => {
		const { container } = renderList();
		const projectCards = cards(container);

		for (const [index, card] of projectCards.entries()) {
			await fireEvent.click(within(card).getByRole('button', { name: 'Project actions' }));
			const edit = within(card).getByRole('menuitem', { name: 'Edit' });
			expect(edit.getAttribute('href')).toBe(`/admin/projects/${index + 1}`);
		}
	});

	it('requires Delete then Confirm delete to call onDelete, and Cancel does not delete', async () => {
		const { container, projects, onDelete } = renderList();
		const card = cards(container)[0];

		await fireEvent.click(within(card).getByRole('button', { name: 'Project actions' }));
		await fireEvent.click(within(card).getByRole('menuitem', { name: 'Delete' }));

		expect(within(card).getByRole('menuitem', { name: 'Confirm delete' })).toBeDefined();
		expect(within(card).getByRole('menuitem', { name: 'Cancel' })).toBeDefined();
		expect(onDelete).not.toHaveBeenCalled();

		await fireEvent.click(within(card).getByRole('menuitem', { name: 'Cancel' }));
		expect(onDelete).not.toHaveBeenCalled();
		expect(within(card).queryByRole('menuitem', { name: 'Confirm delete' })).toBeNull();
		expect(within(card).getByRole('menuitem', { name: 'Delete' })).toBeDefined();

		await fireEvent.click(within(card).getByRole('menuitem', { name: 'Delete' }));
		await fireEvent.click(within(card).getByRole('menuitem', { name: 'Confirm delete' }));
		expect(onDelete).toHaveBeenCalledTimes(1);
		expect(onDelete).toHaveBeenCalledWith(projects[0]);
		expect(within(card).queryByRole('menu')).toBeNull();
	});

	it('reorders via native drag and drop with a full-list {id, sortOrder} payload', async () => {
		const { container, onReorder } = renderList();
		const projectCards = cards(container);

		expect(projectCards[0].getAttribute('draggable')).toBe('true');
		expect(projectCards[1].getAttribute('draggable')).toBe('true');

		await fireEvent.dragStart(projectCards[0]);
		await fireEvent.dragOver(projectCards[2]);
		expect(projectCards[2].classList.contains('admin-drop-target')).toBe(true);
		expect(projectCards[0].classList.contains('admin-drop-target')).toBe(false);

		await fireEvent.drop(projectCards[2]);
		expect(projectCards[2].classList.contains('admin-drop-target')).toBe(false);
		expect(onReorder).toHaveBeenCalledTimes(1);
		expect(onReorder).toHaveBeenCalledWith([
			{ id: 2, sortOrder: 0 },
			{ id: 3, sortOrder: 1 },
			{ id: 1, sortOrder: 2 }
		]);
	});

	it('marks the dragged card with admin-dragging and clears it on dragend', async () => {
		const { container, onReorder } = renderList();
		const projectCards = cards(container);

		expect(container.querySelectorAll('.admin-dragging')).toHaveLength(0);

		await fireEvent.dragStart(projectCards[0]);
		expect(projectCards[0].classList.contains('admin-dragging')).toBe(true);
		expect(projectCards[1].classList.contains('admin-dragging')).toBe(false);
		expect(projectCards[2].classList.contains('admin-dragging')).toBe(false);
		expect(container.querySelectorAll('.admin-dragging')).toHaveLength(1);

		await fireEvent.dragEnd(projectCards[0]);
		expect(projectCards[0].classList.contains('admin-dragging')).toBe(false);
		expect(container.querySelectorAll('.admin-dragging')).toHaveLength(0);
		expect(onReorder).not.toHaveBeenCalled();
	});

	it('shows the end drop zone only while dragging and appends the dragged card on end-zone drop', async () => {
		const { container, onReorder } = renderList();
		const projectCards = cards(container);

		expect(container.querySelector('.admin-drop-end')).toBeNull();

		await fireEvent.dragStart(projectCards[0]);
		const endZone = container.querySelector<HTMLElement>('.admin-drop-end');
		expect(endZone).not.toBeNull();
		expect(endZone?.textContent?.trim()).toBe('Drop here to move to the end');

		await fireEvent.dragOver(endZone!);
		expect(endZone?.classList.contains('admin-drop-end-active')).toBe(true);
		expect(projectCards[0].classList.contains('admin-drop-target')).toBe(false);

		await fireEvent.drop(endZone!);
		expect(onReorder).toHaveBeenCalledTimes(1);
		expect(onReorder).toHaveBeenCalledWith([
			{ id: 2, sortOrder: 0 },
			{ id: 3, sortOrder: 1 },
			{ id: 1, sortOrder: 2 }
		]);
		expect(container.querySelector('.admin-drop-end')).toBeNull();
	});

	it('appends the dragged card to the end when dropped on the grid gap', async () => {
		const { container, onReorder } = renderList();
		const projectCards = cards(container);
		const grid = container.querySelector<HTMLElement>('.admin-grid');
		expect(grid).not.toBeNull();

		await fireEvent.dragStart(projectCards[0]);
		await fireEvent.dragOver(grid!);
		expect(onReorder).not.toHaveBeenCalled();

		await fireEvent.drop(grid!);
		expect(onReorder).toHaveBeenCalledTimes(1);
		expect(onReorder).toHaveBeenCalledWith([
			{ id: 2, sortOrder: 0 },
			{ id: 3, sortOrder: 1 },
			{ id: 1, sortOrder: 2 }
		]);
		expect(container.querySelector('.admin-drop-end')).toBeNull();
	});

	it('clears the drop target on dragend without reordering', async () => {
		const { container, onReorder } = renderList();
		const projectCards = cards(container);

		await fireEvent.dragStart(projectCards[0]);
		await fireEvent.dragOver(projectCards[1]);
		expect(projectCards[1].classList.contains('admin-drop-target')).toBe(true);

		await fireEvent.dragEnd(projectCards[0]);
		expect(projectCards[1].classList.contains('admin-drop-target')).toBe(false);
		expect(onReorder).not.toHaveBeenCalled();
	});

	it('disables dragging and does not reorder when filtered or searching', async () => {
		const { container, onReorder } = renderList();

		await fireEvent.click(await filterButton(container, 'Visible'));
		expect(cards(container)[0].getAttribute('draggable')).toBe('false');
		await fireEvent.dragStart(cards(container)[0]);
		expect(container.querySelector('.admin-drop-end')).toBeNull();
		await fireEvent.dragOver(cards(container)[1]);
		await fireEvent.drop(cards(container)[1]);
		await fireEvent.dragOver(container.querySelector<HTMLElement>('.admin-grid')!);
		await fireEvent.drop(container.querySelector<HTMLElement>('.admin-grid')!);
		expect(onReorder).not.toHaveBeenCalled();

		await fireEvent.click(await filterButton(container, 'All'));
		const input = container.querySelector<HTMLInputElement>('.admin-search');
		await fireEvent.input(input!, { target: { value: 'wokis' } });
		expect(cards(container)[0].getAttribute('draggable')).toBe('false');
		await fireEvent.dragStart(cards(container)[0]);
		expect(container.querySelector('.admin-drop-end')).toBeNull();
		await fireEvent.drop(cards(container)[0]);
		await fireEvent.drop(container.querySelector<HTMLElement>('.admin-grid')!);
		expect(onReorder).not.toHaveBeenCalled();
	});

	it('adds admin-menu-open only to the card whose kebab menu is open', async () => {
		const { container } = renderList();
		const projectCards = cards(container);
		expect(container.querySelectorAll('.admin-project.admin-menu-open')).toHaveLength(0);

		const secondCard = projectCards[1];
		await fireEvent.click(within(secondCard).getByRole('button', { name: 'Project actions' }));

		const openCards = container.querySelectorAll<HTMLElement>('.admin-project.admin-menu-open');
		expect(openCards).toHaveLength(1);
		expect(openCards[0]).toBe(secondCard);
		expect(container.querySelector<HTMLElement>('.admin-project.admin-menu-open h3')?.textContent?.trim()).toBe('ECIBot');
		expect(projectCards[0].classList.contains('admin-menu-open')).toBe(false);
		expect(projectCards[2].classList.contains('admin-menu-open')).toBe(false);

		// Opening another card's menu moves the class to that card only.
		await fireEvent.click(within(projectCards[0]).getByRole('button', { name: 'Project actions' }));
		const movedCards = container.querySelectorAll<HTMLElement>('.admin-project.admin-menu-open');
		expect(movedCards).toHaveLength(1);
		expect(movedCards[0]).toBe(projectCards[0]);
		expect(container.querySelector<HTMLElement>('.admin-project.admin-menu-open h3')?.textContent?.trim()).toBe('Wokis Network');
		expect(secondCard.classList.contains('admin-menu-open')).toBe(false);
		expect(projectCards[2].classList.contains('admin-menu-open')).toBe(false);
	});

	it('removes admin-menu-open from all cards when closing via Escape or outside click', async () => {
		const { container } = renderList();
		const projectCards = cards(container);

		await fireEvent.click(within(projectCards[0]).getByRole('button', { name: 'Project actions' }));
		expect(container.querySelectorAll('.admin-project.admin-menu-open')).toHaveLength(1);

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(container.querySelectorAll('.admin-project.admin-menu-open')).toHaveLength(0);
		for (const card of cards(container)) {
			expect(card.classList.contains('admin-menu-open')).toBe(false);
		}

		await fireEvent.click(within(projectCards[1]).getByRole('button', { name: 'Project actions' }));
		expect(container.querySelectorAll('.admin-project.admin-menu-open')).toHaveLength(1);

		await fireEvent.click(document.body);
		expect(container.querySelectorAll('.admin-project.admin-menu-open')).toHaveLength(0);
		for (const card of cards(container)) {
			expect(card.classList.contains('admin-menu-open')).toBe(false);
		}
	});
});
