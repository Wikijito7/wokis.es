<script lang="ts">
	import type { Project, ReorderItem } from '#lib/types';

	let {
		projects,
		onReorder,
		onToggle,
		onDelete,
		onCreate,
		error = ''
	}: {
		projects: Project[];
		onReorder: (order: ReorderItem[]) => void;
		onToggle: (project: Project, field: 'visible' | 'featured') => void;
		onDelete: (project: Project) => void;
		onCreate: () => void;
		error?: string;
	} = $props();

	type FilterValue = 'all' | 'visible' | 'hidden' | 'featured';

	const EYE_ICON = {
		viewBox: '0 0 576 512',
		path: 'M572.52 241.4C518.29 135.59 410.93 64 288 64S57.68 135.64 3.48 241.41a32.35 32.35 0 0 0 0 29.19C57.71 376.41 165.07 448 288 448s230.32-71.64 284.52-177.41a32.35 32.35 0 0 0 0-29.19zM288 400a144 144 0 1 1 144-144 143.93 143.93 0 0 1-144 144zm0-240a95.31 95.31 0 0 0-25.31 3.79 47.85 47.85 0 0 1-66.9 66.9A95.78 95.78 0 1 0 288 160z'
	};

	const EYE_SLASH_ICON = {
		viewBox: '0 0 640 512',
		path: 'M320 400c-75.85 0-137.25-58.71-142.9-133.11L72.2 185.82c-13.79 17.3-26.48 35.59-36.72 55.59a32.35 32.35 0 0 0 0 29.19C89.71 376.41 197.07 448 320 448c26.91 0 52.87-4 77.89-10.46L346 397.39a144.13 144.13 0 0 1-26 2.61zm313.82 58.1l-110.55-85.44a331.25 331.25 0 0 0 81.25-102.07 32.35 32.35 0 0 0 0-29.19C550.29 135.59 442.93 64 320 64a308.15 308.15 0 0 0-147.32 37.7L45.46 3.37A16 16 0 0 0 23 6.18L3.37 31.45A16 16 0 0 0 6.18 53.9l588.36 454.73a16 16 0 0 0 22.46-2.81l19.64-25.27a16 16 0 0 0-2.82-22.45zm-183.72-142l-39.3-30.38A94.75 94.75 0 0 0 416 256a94.76 94.76 0 0 0-121.31-92.21A47.65 47.65 0 0 1 304 192a46.64 46.64 0 0 1-1.54 10l-73.61-56.89A142.31 142.31 0 0 1 320 112a143.92 143.92 0 0 1 144 144c0 21.63-5.29 41.79-13.9 60.11z'
	};

	const STAR_SOLID_ICON = {
		viewBox: '0 0 576 512',
		path: 'M259.3 17.8L194 150.2 47.9 171.5c-26.2 3.8-36.7 36.1-17.7 54.6l105.7 103-25 145.5c-4.5 26.3 23.2 46 46.4 33.7L288 439.6l130.7 68.7c23.2 12.2 50.9-7.4 46.4-33.7l-25-145.5 105.7-103c19-18.5 8.5-50.8-17.7-54.6L382 150.2 316.7 17.8c-11.7-23.6-45.6-23.9-57.4 0z'
	};

	const STAR_REGULAR_ICON = {
		viewBox: '0 0 576 512',
		path: 'M528.1 171.5L382 150.2 316.7 17.8c-11.7-23.6-45.6-23.9-57.4 0L194 150.2 47.9 171.5c-26.2 3.8-36.7 36.1-17.7 54.6l105.7 103-25 145.5c-4.5 26.3 23.2 46 46.4 33.7L288 439.6l130.7 68.7c23.2 12.2 50.9-7.4 46.4-33.7l-25-145.5 105.7-103c19-18.5 8.5-50.8-17.7-54.6zM388.6 312.3l23.7 138.4L288 385.4l-124.3 65.3 23.7-138.4-100.6-98 139-20.2 62.2-126 62.2 126 139 20.2-100.6 98z'
	};

	const filters: { value: FilterValue; label: string }[] = [
		{ value: 'all', label: 'All' },
		{ value: 'visible', label: 'Visible' },
		{ value: 'hidden', label: 'Hidden' },
		{ value: 'featured', label: 'Featured' }
	];

	let search = $state('');
	let filter = $state<FilterValue>('all');
	let openId = $state<number | null>(null);
	let confirmId = $state<number | null>(null);
	let dragId = $state<number | null>(null);
	let dropId = $state<number | null>(null);
	let endDropActive = $state(false);
	let filterOpen = $state(false);

	let filtered = $derived.by(() => {
		const needle = search.trim().toLowerCase();
		return projects.filter((project) => {
			const matchesSearch =
				!needle ||
				project.title.toLowerCase().includes(needle) ||
				project.slug.toLowerCase().includes(needle) ||
				(project.tags ?? []).some((tag) => tag.toLowerCase().includes(needle));

			if (!matchesSearch) return false;

			switch (filter) {
				case 'visible':
					return project.visible;
				case 'hidden':
					return !project.visible;
				case 'featured':
					return project.featured;
				default:
					return true;
			}
		});
	});

	let canDrag = $derived(filter === 'all' && search.trim() === '');

	function closeMenu() {
		openId = null;
		confirmId = null;
	}

	function handleWindowClick() {
		if (openId !== null) closeMenu();
		if (filterOpen) filterOpen = false;
	}

	function handleWindowKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			closeMenu();
			filterOpen = false;
		}
	}

	function toggleMenu(project: Project) {
		if (openId === project.id) {
			closeMenu();
		} else {
			openId = project.id;
			confirmId = null;
		}
	}

	function handleDragStart(event: DragEvent, project: Project) {
		if (!canDrag) {
			event.preventDefault();
			return;
		}
		event.stopPropagation();
		dragId = project.id;
		endDropActive = false;
		if (event.dataTransfer) {
			event.dataTransfer.setData('text/plain', String(project.id));
			event.dataTransfer.effectAllowed = 'move';
			if (typeof event.dataTransfer.setDragImage === 'function') {
				event.dataTransfer.setDragImage(event.currentTarget as Element, 16, 16);
			}
		}
	}

	function handleDragOver(event: DragEvent, project: Project) {
		if (!canDrag || dragId === null) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		if (dragId !== project.id) dropId = project.id;
	}

	function handleDrop(event: DragEvent, project: Project) {
		event.preventDefault();
		event.stopPropagation();
		if (!canDrag || dragId === null) {
			dragId = null;
			dropId = null;
			endDropActive = false;
			return;
		}

		const fromId = dragId;
		const toId = project.id;
		dragId = null;
		dropId = null;
		endDropActive = false;

		if (fromId === toId) return;

		const order = [...projects];
		const fromIndex = order.findIndex((p) => p.id === fromId);
		const toIndex = order.findIndex((p) => p.id === toId);
		if (fromIndex < 0 || toIndex < 0) return;

		const [moved] = order.splice(fromIndex, 1);
		order.splice(toIndex, 0, moved);
		onReorder(order.map((p, index) => ({ id: p.id, sortOrder: index })));
	}

	function handleGridDragOver(event: DragEvent) {
		if (!canDrag || dragId === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		dropId = null;
		endDropActive = true;
	}

	function handleGridDragLeave(event: DragEvent) {
		const next = event.relatedTarget;
		if (next instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(next)) {
			return;
		}
		endDropActive = false;
	}

	function dropAtEnd(event: DragEvent) {
		event.preventDefault();
		event.stopPropagation();
		if (!canDrag || dragId === null) {
			dragId = null;
			dropId = null;
			endDropActive = false;
			return;
		}

		const fromId = dragId;
		dragId = null;
		dropId = null;
		endDropActive = false;

		const order = [...projects];
		const fromIndex = order.findIndex((p) => p.id === fromId);
		if (fromIndex < 0) return;
		const [moved] = order.splice(fromIndex, 1);
		order.push(moved);
		onReorder(order.map((p, index) => ({ id: p.id, sortOrder: index })));
	}

	function handleDragEnd() {
		dragId = null;
		dropId = null;
		endDropActive = false;
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<h2>Projects</h2>

<div class="admin-toolbar">
	<input class="admin-search" type="search" placeholder="Search projects…" bind:value={search} />

	<div class="admin-filter-wrap">
		<button
			type="button"
			class="admin-btn admin-btn--secondary admin-filter-trigger"
			aria-label="Filters"
			aria-haspopup="true"
			aria-expanded={filterOpen}
			aria-pressed={filter !== 'all'}
			onclick={(event) => {
				event.stopPropagation();
				filterOpen = !filterOpen;
			}}
		>
			<i class="fas fa-filter" aria-hidden="true"></i>
		</button>

		{#if filterOpen}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions -->
			<div
				class="admin-filter-panel admin-segmented"
				role="group"
				aria-label="Filter projects"
				onclick={(event) => event.stopPropagation()}
			>
				{#each filters as option (option.value)}
					<button
						type="button"
						class={'admin-btn admin-btn--secondary' + (filter === option.value ? ' admin-segmented-active' : '')}
						aria-pressed={filter === option.value}
						onclick={() => {
							filter = option.value;
							filterOpen = false;
						}}
					>
						{option.label}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<button type="button" class="admin-btn admin-btn--primary" onclick={onCreate}>New project</button>
</div>

{#if error}
	<p class="admin-error">{error}</p>
{/if}

{#if projects.length === 0}
	<p>No projects yet.</p>
{:else if filtered.length === 0}
	<p>No projects match your filters.</p>
{:else}
	<div
		class="admin-grid"
		role="group"
		aria-label="Projects"
		ondragover={handleGridDragOver}
		ondragleave={handleGridDragLeave}
		ondrop={dropAtEnd}
	>
		{#each filtered as project (project.id)}
			<article
				class={'admin-project' + (dropId === project.id ? ' admin-drop-target' : '') + (dragId === project.id ? ' admin-dragging' : '') + (openId === project.id ? ' admin-menu-open' : '')}
				draggable={canDrag}
				ondragstart={(event) => handleDragStart(event, project)}
				ondragover={(event) => handleDragOver(event, project)}
				ondrop={(event) => handleDrop(event, project)}
				ondragend={handleDragEnd}
			>
				<div class="admin-project-head">
					<h3 class="admin-project-title">{project.title}</h3>

					<div class="admin-status">
						<span class={'admin-status-icon' + (project.visible ? ' admin-status-icon--on' : '')}>
							<svg
								class="admin-status-svg {project.visible ? 'status-eye' : 'status-eye-slash'}"
								viewBox={project.visible ? EYE_ICON.viewBox : EYE_SLASH_ICON.viewBox}
								fill="currentColor"
								data-fa-i2svg=""
								aria-label={project.visible ? 'Visible' : 'Hidden'}
							>
								<path d={project.visible ? EYE_ICON.path : EYE_SLASH_ICON.path} />
							</svg>
						</span>
						<span class={'admin-status-icon' + (project.featured ? ' admin-status-icon--on' : '')}>
							<svg
								class="admin-status-svg {project.featured ? 'status-star-solid' : 'status-star-regular'}"
								viewBox={project.featured ? STAR_SOLID_ICON.viewBox : STAR_REGULAR_ICON.viewBox}
								fill="currentColor"
								data-fa-i2svg=""
								aria-label={project.featured ? 'Featured' : 'Not featured'}
							>
								<path d={project.featured ? STAR_SOLID_ICON.path : STAR_REGULAR_ICON.path} />
							</svg>
						</span>
						<button
							type="button"
							class="admin-kebab"
							aria-label="Project actions"
							aria-haspopup="menu"
							aria-expanded={openId === project.id}
							onclick={(event) => {
								event.stopPropagation();
								toggleMenu(project);
							}}
						>
							<i class="fas fa-ellipsis-v" aria-hidden="true"></i>
						</button>

						{#if openId === project.id}
							<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
							<div class="admin-menu" role="menu" tabindex="-1" onclick={(event) => event.stopPropagation()}>
								<button
									type="button"
									class="admin-menu-item"
									role="menuitem"
									onclick={() => {
										closeMenu();
										onToggle(project, 'visible');
									}}
								>
									{project.visible ? 'Hide' : 'Show'}
								</button>
								<button
									type="button"
									class="admin-menu-item"
									role="menuitem"
									onclick={() => {
										closeMenu();
										onToggle(project, 'featured');
									}}
								>
									{project.featured ? 'Unfeature' : 'Feature'}
								</button>
								<a class="admin-menu-item" role="menuitem" href={'/admin/projects/' + project.id}>Edit</a>
								{#if confirmId === project.id}
									<button
										type="button"
										class="admin-menu-item admin-menu-item--danger"
										role="menuitem"
										onclick={() => {
											closeMenu();
											onDelete(project);
										}}
									>
										Confirm delete
									</button>
									<button
										type="button"
										class="admin-menu-item"
										role="menuitem"
										onclick={() => (confirmId = null)}
									>
										Cancel
									</button>
								{:else}
									<button
										type="button"
										class="admin-menu-item admin-menu-item--danger"
										role="menuitem"
										onclick={() => (confirmId = project.id)}
									>
										Delete
									</button>
								{/if}
							</div>
						{/if}
					</div>
				</div>

				{#if project.image}
					<img class="admin-preview" src={project.image} alt={project.imageAlt} draggable="false" />
				{/if}

				{#each project.languages ?? [] as language}
					<span class="admin-lang"><span class="circle {language.className}" style={language.color ? 'background-color: ' + language.color : undefined}></span>{language.label}</span>
				{/each}
			</article>
		{/each}
		{#if dragId !== null}
			<div
				class={'admin-drop-end' + (endDropActive ? ' admin-drop-end-active' : '')}
				role="group"
				aria-label="Move to end"
				ondragover={(event) => {
					event.preventDefault();
					event.stopPropagation();
					if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
					dropId = null;
					endDropActive = true;
				}}
				ondrop={dropAtEnd}
			>
				Drop here to move to the end
			</div>
		{/if}
	</div>
{/if}
