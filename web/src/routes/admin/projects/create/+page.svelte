<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import AdminShell from '#lib/components/admin/AdminShell.svelte';
	import ProjectEditor from '#lib/components/admin/ProjectEditor.svelte';
	import { ApiError, adminCreateProject, getAdminSession } from '#lib/api';
	import type { NewProject } from '#lib/types';

	let loading = $state(true);
	let authenticated = $state(false);
	let error = $state('');

	onMount(() => {
		void (async () => {
			try {
				const session = await getAdminSession();
				if (session.authenticated !== true) {
					await goto('/admin');
					return;
				}
				authenticated = true;
			} catch {
				await goto('/admin');
			} finally {
				loading = false;
			}
		})();
	});

	async function handleSave(payload: NewProject) {
		error = '';
		try {
			await adminCreateProject(payload);
			await goto('/admin');
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Could not create project.';
			throw e;
		}
	}

	function handleCancel() {
		void goto('/admin');
	}
</script>

<AdminShell title="New project" subtitle="Add a project to the portfolio.">
	{#if loading}
		<p>Checking session…</p>
	{:else if authenticated}
		<ProjectEditor onSave={handleSave} onCancel={handleCancel} {error} />
	{/if}
</AdminShell>
