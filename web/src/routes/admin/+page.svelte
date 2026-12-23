<script lang="ts">
	import { onMount } from 'svelte';
	import {
		ApiError,
		adminCreateProject,
		adminDeleteProject,
		adminGetProjects,
		adminLogin,
		adminLogout,
		adminUpdateProject,
		getAdminSession
	} from '#lib/api';
	import type { LanguageClassName, NewProject, Project } from '#lib/types';
	import {
		buildProjectPayload,
		computeReorder,
		toForm,
		type ProjectForm
	} from '#lib/adminLogic';
	import Nav from '#lib/components/Nav.svelte';
	import Footer from '#lib/components/Footer.svelte';

	const LANGUAGE_CLASSES: LanguageClassName[] = ['java', 'python', 'kotlin', 'javascript', 'sass'];

	let loading = $state(true);
	let authenticated = $state(false);
	let loggingIn = $state(false);
	let password = $state('');
	let loginError = $state('');

	let projects = $state<Project[]>([]);
	let loadError = $state('');
	let busyId = $state<number | null>(null);
	let deletingId = $state<number | null>(null);
	let reordering = $state(false);

	let showForm = $state(false);
	let editingId = $state<number | null>(null);
	let saving = $state(false);
	let formError = $state('');
	let form = $state<ProjectForm>(emptyForm());

	let sortedProjects = $derived([...projects].sort((a, b) => a.sortOrder - b.sortOrder));

	function emptyForm(): ProjectForm {
		return {
			title: '',
			featuredTitle: '',
			description: [{ type: 'text', text: '', label: '', href: '' }],
			image: '',
			imageAlt: '',
			languages: [],
			links: [],
			visible: true,
			featured: false,
			sortOrder: 0
		};
	}

	function errorMessage(error: unknown): string {
		if (error instanceof Error) return error.message;
		return 'Unexpected error';
	}

	function nextSortOrder(): number {
		if (sortedProjects.length === 0) return 0;
		return Math.max(...sortedProjects.map((project) => project.sortOrder)) + 1;
	}

	async function reload() {
		try {
			const list = await adminGetProjects();
			projects = [...list].sort((a, b) => a.sortOrder - b.sortOrder);
			authenticated = true;
			loadError = '';
		} catch (error) {
			if (error instanceof ApiError && error.status === 401) {
				authenticated = false;
				projects = [];
			} else {
				loadError = errorMessage(error);
			}
		}
	}

	function handleAuthError(error: unknown): string {
		if (error instanceof ApiError && error.status === 401) {
			authenticated = false;
			projects = [];
			return 'Your session has expired. Please sign in again.';
		}
		return errorMessage(error);
	}

	onMount(() => {
		void (async () => {
			try {
				const session = await getAdminSession();
				if (session.authenticated === true) {
					await reload();
				} else {
					authenticated = false;
				}
			} catch (error) {
				if (error instanceof ApiError && error.status === 401) {
					authenticated = false;
				} else {
					loginError = errorMessage(error);
				}
			} finally {
				loading = false;
			}
		})();
	});

	async function handleLogin(event: SubmitEvent) {
		event.preventDefault();
		if (loggingIn) return;
		loggingIn = true;
		loginError = '';
		try {
			await adminLogin(password);
			password = '';
			authenticated = true;
			await reload();
		} catch (error) {
			if (error instanceof ApiError && error.status === 401) {
				loginError = 'Incorrect password.';
			} else {
				loginError = errorMessage(error);
			}
		} finally {
			loggingIn = false;
		}
	}

	async function handleLogout() {
		try {
			await adminLogout();
		} catch (error) {
			console.error('Failed to log out', error);
		}
		authenticated = false;
		projects = [];
		showForm = false;
		editingId = null;
		password = '';
		loadError = '';
		loginError = '';
	}

	async function toggleField(project: Project, field: 'visible' | 'featured') {
		busyId = project.id;
		loadError = '';
		try {
			const updated: Project =
				field === 'visible'
					? { ...project, visible: !project.visible }
					: { ...project, featured: !project.featured };
			await adminUpdateProject(updated);
			await reload();
		} catch (error) {
			loadError = handleAuthError(error);
		} finally {
			busyId = null;
		}
	}

	async function deleteProject(project: Project) {
		if (!confirm(`Delete "${project.title}"? This cannot be undone.`)) return;
		deletingId = project.id;
		loadError = '';
		try {
			await adminDeleteProject(project.id);
			if (editingId === project.id) {
				showForm = false;
				editingId = null;
			}
			await reload();
		} catch (error) {
			loadError = handleAuthError(error);
		} finally {
			deletingId = null;
		}
	}

	async function moveProject(project: Project, direction: -1 | 1) {
		const changes = computeReorder(sortedProjects, project.id, direction === -1 ? 'up' : 'down');
		if (changes.length === 0) return;

		reordering = true;
		loadError = '';
		try {
			for (const change of changes) {
				const item = sortedProjects.find((entry) => entry.id === change.id);
				if (!item) continue;
				await adminUpdateProject({ ...item, sortOrder: change.sortOrder });
			}
			await reload();
		} catch (error) {
			const message = handleAuthError(error);
			await reload();
			loadError = message;
		} finally {
			reordering = false;
		}
	}

	function openNewProject() {
		editingId = null;
		form = { ...emptyForm(), sortOrder: nextSortOrder() };
		formError = '';
		showForm = true;
	}

	function openEditProject(project: Project) {
		editingId = project.id;
		form = toForm(project);
		formError = '';
		showForm = true;
	}

	function closeForm() {
		showForm = false;
		editingId = null;
		formError = '';
	}

	function addTextSegment() {
		form.description.push({ type: 'text', text: '', label: '', href: '' });
	}

	function addLinkSegment() {
		form.description.push({ type: 'link', text: '', label: '', href: '' });
	}

	function removeSegment(index: number) {
		form.description.splice(index, 1);
	}

	function addLanguage() {
		form.languages.push({ label: '', className: 'java' });
	}

	function removeLanguage(index: number) {
		form.languages.splice(index, 1);
	}

	function addLink() {
		form.links.push({ label: '', href: '' });
	}

	function removeLink(index: number) {
		form.links.splice(index, 1);
	}

	async function saveProject(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return;
		formError = '';

		let payload: NewProject;
		try {
			payload = buildProjectPayload(form);
		} catch (error) {
			formError = error instanceof Error ? error.message : 'Invalid project form.';
			return;
		}

		saving = true;
		loadError = '';
		try {
			if (editingId === null) {
				await adminCreateProject(payload);
			} else {
				await adminUpdateProject({ ...payload, id: editingId });
			}
			showForm = false;
			editingId = null;
			await reload();
		} catch (error) {
			formError = handleAuthError(error);
		} finally {
			saving = false;
		}
	}
</script>

<Nav />

<main class="admin-main">
	<section class="admin-panel">
		<h1>Admin</h1>

		{#if loading}
			<p>Checking session…</p>
		{:else if !authenticated}
			<form class="admin-login" onsubmit={handleLogin}>
				<h2>Sign in</h2>
				<label>
					Password
					<input
						id="admin-password"
						name="password"
						type="password"
						bind:value={password}
						autocomplete="current-password"
						required
					>
				</label>
				{#if loginError}
					<p class="admin-error">{loginError}</p>
				{/if}
				<button type="submit" disabled={loggingIn}>
					{loggingIn ? 'Signing in…' : 'Sign in'}
				</button>
			</form>
		{:else}
			<div class="admin-toolbar">
				<button type="button" onclick={openNewProject}>New project</button>
				<button type="button" onclick={handleLogout}>Log out</button>
			</div>

			{#if loadError}
				<p class="admin-error">{loadError}</p>
			{/if}

			{#if showForm}
				<form class="admin-form" onsubmit={saveProject}>
					<h2>{editingId === null ? 'New project' : 'Edit project'}</h2>

					<label>Title <input type="text" bind:value={form.title} required></label>
					<label>
						Featured title (homepage override)
						<input type="text" bind:value={form.featuredTitle}>
					</label>
					<label>Image URL <input type="text" bind:value={form.image}></label>
					<label>Image alt <input type="text" bind:value={form.imageAlt}></label>

					<h3>Description</h3>
					{#each form.description as segment, index (index)}
						<div class="admin-row">
							<label>
								Type
								<select bind:value={segment.type}>
									<option value="text">Text</option>
									<option value="link">Link</option>
								</select>
							</label>
							{#if segment.type === 'text'}
								<label class="admin-grow">
									Text
									<textarea rows="2" bind:value={segment.text}></textarea>
								</label>
							{:else}
								<label>
									Label
									<input type="text" bind:value={segment.label}>
								</label>
								<label class="admin-grow">
									Href
									<input type="url" bind:value={segment.href}>
								</label>
							{/if}
							<button type="button" onclick={() => removeSegment(index)}>Remove</button>
						</div>
					{/each}
					<div class="admin-actions">
						<button type="button" onclick={addTextSegment}>Add text</button>
						<button type="button" onclick={addLinkSegment}>Add link</button>
					</div>

					<h3>Languages</h3>
					{#each form.languages as language, index (index)}
						<div class="admin-row">
							<label>
								Label
								<input type="text" bind:value={language.label}>
							</label>
							<label>
								Class
								<select bind:value={language.className}>
									{#each LANGUAGE_CLASSES as className (className)}
										<option value={className}>{className}</option>
									{/each}
								</select>
							</label>
							<button type="button" onclick={() => removeLanguage(index)}>Remove</button>
						</div>
					{/each}
					<div class="admin-actions">
						<button type="button" onclick={addLanguage}>Add language</button>
					</div>

					<h3>Links</h3>
					{#each form.links as link, index (index)}
						<div class="admin-row">
							<label>
								Label
								<input type="text" bind:value={link.label}>
							</label>
							<label class="admin-grow">
								Href
								<input type="url" bind:value={link.href}>
							</label>
							<button type="button" onclick={() => removeLink(index)}>Remove</button>
						</div>
					{/each}
					<div class="admin-actions">
						<button type="button" onclick={addLink}>Add link</button>
					</div>

					<h3>Visibility</h3>
					<div class="admin-checks">
						<label>
							<input type="checkbox" bind:checked={form.visible}>
							Visible
						</label>
						<label>
							<input type="checkbox" bind:checked={form.featured}>
							Featured
						</label>
						<label>
							Sort order
							<input type="number" bind:value={form.sortOrder}>
						</label>
					</div>

					{#if formError}
						<p class="admin-error">{formError}</p>
					{/if}

					<div class="admin-actions">
						<button type="submit" disabled={saving}>
							{saving ? 'Saving…' : editingId === null ? 'Create project' : 'Save changes'}
						</button>
						<button type="button" onclick={closeForm} disabled={saving}>Cancel</button>
					</div>
				</form>
			{/if}

			<h2>Projects</h2>
			{#if sortedProjects.length === 0}
				<p>No projects yet.</p>
			{/if}

			{#each sortedProjects as project, index (project.id)}
				<article class="admin-project">
					<div class="admin-project-head">
						<h3>{project.title}</h3>
						<div class="admin-badges">
							<span class="admin-badge {project.visible ? 'admin-badge-on' : ''}">
								{project.visible ? 'Visible' : 'Hidden'}
							</span>
							{#if project.featured}
								<span class="admin-badge admin-badge-on">Featured</span>
							{/if}
						</div>
					</div>
					<p class="admin-meta">
						id {project.id} · sortOrder {project.sortOrder}
						{#if project.image}
							· {project.image}
						{/if}
					</p>
					{#if project.languages.length > 0}
						<p class="admin-meta">
							{#each project.languages as language, languageIndex (languageIndex)}
								<span class="admin-lang">{language.label} ({language.className})</span>
							{/each}
						</p>
					{/if}
					<div class="admin-actions">
						<button
							type="button"
							disabled={reordering || index === 0}
							onclick={() => moveProject(project, -1)}
						>Move up</button>
						<button
							type="button"
							disabled={reordering || index === sortedProjects.length - 1}
							onclick={() => moveProject(project, 1)}
						>Move down</button>
						<button
							type="button"
							disabled={busyId === project.id}
							onclick={() => toggleField(project, 'visible')}
						>{project.visible ? 'Hide' : 'Show'}</button>
						<button
							type="button"
							disabled={busyId === project.id}
							onclick={() => toggleField(project, 'featured')}
						>{project.featured ? 'Unfeature' : 'Feature'}</button>
						<button type="button" onclick={() => openEditProject(project)}>Edit</button>
						<button
							type="button"
							disabled={deletingId === project.id}
							onclick={() => deleteProject(project)}
						>Delete</button>
					</div>
				</article>
			{/each}
		{/if}
	</section>
</main>

<Footer />

<style>
	.admin-main {
		padding-top: 5em;
		min-height: 60vh;
	}

	.admin-panel {
		width: min(100%, 1100px);
		margin: 0 auto;
		padding: 1em;
		text-align: left;
	}

	.admin-login {
		display: flex;
		flex-direction: column;
		gap: 0.75em;
		max-width: 360px;
		margin: 0 auto;
		text-align: left;
	}

	.admin-login label {
		display: flex;
		flex-direction: column;
		gap: 0.25em;
	}

	.admin-toolbar {
		display: flex;
		gap: 0.5em;
		margin-bottom: 1em;
	}

	.admin-form {
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		padding: 1em;
		margin-bottom: 1.5em;
		border: 1px solid #d0d7de;
		border-radius: 0.5em;
		background: #f6f8fa;
	}

	.admin-form label {
		display: flex;
		flex-direction: column;
		gap: 0.2em;
	}

	.admin-checks {
		display: flex;
		flex-wrap: wrap;
		gap: 1em;
		align-items: center;
	}

	.admin-checks label {
		flex-direction: row;
		align-items: center;
		gap: 0.4em;
	}

	.admin-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5em;
		align-items: end;
		padding: 0.5em;
		border: 1px solid #d0d7de;
		border-radius: 0.4em;
		background: #fff;
	}

	.admin-grow {
		flex: 1 1 220px;
	}

	.admin-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4em;
		margin: 0.5em 0;
	}

	.admin-project {
		padding: 0.75em 1em;
		margin-bottom: 0.75em;
		border: 1px solid #d0d7de;
		border-radius: 0.5em;
	}

	.admin-project-head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5em;
		align-items: center;
		justify-content: space-between;
	}

	.admin-project-head h3 {
		margin: 0;
	}

	.admin-badges {
		display: flex;
		gap: 0.4em;
	}

	.admin-badge {
		padding: 0.15em 0.6em;
		border-radius: 999px;
		background: #6e7781;
		color: white;
		font-size: 0.8em;
	}

	.admin-badge-on {
		background: #007b3f;
	}

	.admin-meta {
		margin: 0.3em 0;
		color: #57606a;
		font-size: 0.9em;
	}

	.admin-lang {
		margin-right: 0.6em;
	}

	.admin-error {
		color: #cf222e;
		font-weight: 600;
	}

	.admin-panel input:not([type='checkbox']),
	.admin-panel textarea,
	.admin-panel select {
		padding: 0.35em 0.5em;
		font: inherit;
	}

	.admin-panel button {
		padding: 0.4em 0.8em;
		font: inherit;
		cursor: pointer;
	}
</style>
