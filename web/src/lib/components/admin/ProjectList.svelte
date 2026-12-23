<script lang="ts">
	import type { Project } from '#lib/types';

	let {
		projects,
		onReorder,
		onToggle,
		onDelete,
		onCreate,
		error = ''
	}: {
		projects: Project[];
		onReorder: (id: number, direction: 'up' | 'down') => void;
		onToggle: (project: Project, field: 'visible' | 'featured') => void;
		onDelete: (project: Project) => void;
		onCreate: () => void;
		error?: string;
	} = $props();

	let search = $state('');
	let filter = $state<'all' | 'visible' | 'hidden' | 'featured'>('all');
	let confirmId = $state<number | null>(null);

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

	function indexInFiltered(project: Project): number {
		return filtered.findIndex((p) => p.id === project.id);
	}
</script>

<h2>Projects</h2>

<div class="admin-toolbar">
	<button type="button" class="admin-btn admin-btn--primary" onclick={onCreate}>New project</button>
	<input class="admin-search" type="search" placeholder="Search projects…" bind:value={search} />
	<select
		class="admin-filters"
		value={filter}
		onchange={(event) => {
			filter = event.currentTarget.value as 'all' | 'visible' | 'hidden' | 'featured';
		}}
	>
		<option value="all">All</option>
		<option value="visible">Visible</option>
		<option value="hidden">Hidden</option>
		<option value="featured">Featured</option>
	</select>
</div>

{#if error}
	<p class="admin-error">{error}</p>
{/if}

{#if projects.length === 0}
	<p>No projects yet.</p>
{:else if filtered.length === 0}
	<p>No projects match your filters.</p>
{:else}
	<div class="admin-grid">
		{#each filtered as project (project.id)}
			<article class="admin-project">
				<div class="admin-project-head">
					<h3>{project.title}</h3>
					<div class="admin-badges">
						<span class="admin-badge {project.visible ? 'admin-badge--on' : 'admin-badge--off'}">{project.visible ? 'Visible' : 'Hidden'}</span>
						{#if project.featured}
							<span class="admin-badge admin-badge--on">Featured</span>
						{:else}
							<span class="admin-badge admin-badge--off">Not featured</span>
						{/if}
					</div>
				</div>

				{#if project.image}
					<img class="admin-preview" src={project.image} alt={project.imageAlt} />
				{/if}

				<p class="admin-meta">id {project.id} · sortOrder {project.sortOrder} · {project.image}</p>
				<p class="admin-meta">/projects/{project.slug}</p>

				{#each project.languages ?? [] as language}
					<span class="admin-lang"><span class="circle {language.className}"></span>{language.label}</span>
				{/each}

				<div class="admin-actions">
					<button
						type="button"
						class="admin-btn admin-btn--secondary"
						disabled={indexInFiltered(project) === 0}
						onclick={() => onReorder(project.id, 'up')}
					>
						Move up
					</button>
					<button
						type="button"
						class="admin-btn admin-btn--secondary"
						disabled={indexInFiltered(project) === filtered.length - 1}
						onclick={() => onReorder(project.id, 'down')}
					>
						Move down
					</button>
					<button
						type="button"
						class="admin-btn admin-btn--secondary"
						onclick={() => onToggle(project, 'visible')}
					>
						{project.visible ? 'Hide' : 'Show'}
					</button>
					<button
						type="button"
						class="admin-btn admin-btn--secondary"
						onclick={() => onToggle(project, 'featured')}
					>
						{project.featured ? 'Unfeature' : 'Feature'}
					</button>
					<a class="admin-btn admin-btn--secondary" href={'/admin/projects/' + project.id}>Edit</a>
					{#if confirmId === project.id}
						<button
							type="button"
							class="admin-btn admin-btn--danger"
							onclick={() => {
								confirmId = null;
								onDelete(project);
							}}
						>
							Confirm delete
						</button>
						<button
							type="button"
							class="admin-btn admin-btn--secondary"
							onclick={() => (confirmId = null)}
						>
							Cancel
						</button>
					{:else}
						<button
							type="button"
							class="admin-btn admin-btn--danger"
							onclick={() => (confirmId = project.id)}
						>
							Delete
						</button>
					{/if}
				</div>
			</article>
		{/each}
	</div>
{/if}
