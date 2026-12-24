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
						<span class="admin-status-icon">
							<i
								class="fas {project.visible ? 'fa-eye' : 'fa-eye-slash'}"
								aria-label={project.visible ? 'Visible' : 'Hidden'}
							></i>
						</span>
						<span class="admin-status-icon">
							<i
								class="{project.featured ? 'fas' : 'far'} fa-star"
								aria-label={project.featured ? 'Featured' : 'Not featured'}
							></i>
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
