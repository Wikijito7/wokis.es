<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ApiError, adminGetProjects, adminUpdateProject, getAdminSession } from '#lib/api';
	import type { NewProject, Project } from '#lib/types';
	import AdminShell from '#lib/components/admin/AdminShell.svelte';
	import ProjectEditor from '#lib/components/admin/ProjectEditor.svelte';

	const id = $derived(Number(page.params.id));

	let loading = $state(true);
	let project = $state<Project | null>(null);
	let loadError = $state('');
	let error = $state('');

	function errorMessage(e: unknown, fallback: string): string {
		return e instanceof Error ? e.message : fallback;
	}

	onMount(() => {
		void (async () => {
			try {
				const session = await getAdminSession();
				if (!session.authenticated) {
					await goto('/admin');
					return;
				}
				const list = await adminGetProjects();
				project = list.find((p) => p.id === id) ?? null;
			} catch (e) {
				if (e instanceof ApiError && e.status === 401) {
					await goto('/admin');
					return;
				}
				loadError = errorMessage(e, 'Could not load project.');
			} finally {
				loading = false;
			}
		})();
	});

	async function handleSave(payload: NewProject) {
		error = '';
		try {
			await adminUpdateProject({ ...payload, id });
			await goto('/admin');
		} catch (e) {
			error = errorMessage(e, 'Could not save project.');
			throw e;
		}
	}

	function handleCancel() {
		void goto('/admin');
	}
</script>

<AdminShell title="Edit project" subtitle="Update project details.">
	{#if loading}
		<p>Loading project…</p>
	{:else if loadError}
		<p class="admin-error" role="alert">{loadError}</p>
		<p><a href="/admin">← Back to admin</a></p>
	{:else if !project}
		<p>Project not found.</p>
		<p><a href="/admin">← Back to admin</a></p>
	{:else}
		<ProjectEditor {project} onSave={handleSave} onCancel={handleCancel} {error} />
	{/if}
</AdminShell>
