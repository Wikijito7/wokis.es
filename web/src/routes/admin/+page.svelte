<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import {
		ApiError,
		adminDeleteProject,
		adminGetProjects,
		adminLogin,
		adminLogout,
		adminUpdateProject,
		getAdminSession
	} from '#lib/api';
	import { computeReorder } from '#lib/adminLogic';
	import type { Project } from '#lib/types';
	import AdminShell from '#lib/components/admin/AdminShell.svelte';
	import AdminLogin from '#lib/components/admin/AdminLogin.svelte';
	import ProjectList from '#lib/components/admin/ProjectList.svelte';

	let loading = $state(true);
	let authenticated = $state(false);
	let loggingIn = $state(false);
	let loginError = $state('');
	let loadError = $state('');
	let projects = $state<Project[]>([]);
	let reordering = $state(false);

	let sortedProjects = $derived([...projects].sort((a, b) => a.sortOrder - b.sortOrder));

	function errorMessage(error: unknown): string {
		if (error instanceof Error) return error.message;
		return 'Unexpected error';
	}

	function handleAuthError(error: unknown): string {
		if (error instanceof ApiError && error.status === 401) {
			authenticated = false;
			projects = [];
			return 'Your session has expired. Please sign in again.';
		}
		return errorMessage(error);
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

	async function handleLogin(password: string) {
		if (loggingIn) return;
		loggingIn = true;
		loginError = '';
		try {
			await adminLogin(password);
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
		loadError = '';
		loginError = '';
	}

	function handleCreate() {
		void goto('/admin/projects/create');
	}

	async function handleToggle(project: Project, field: 'visible' | 'featured') {
		loadError = '';
		try {
			await adminUpdateProject({ ...project, [field]: !project[field] });
			await reload();
		} catch (error) {
			loadError = handleAuthError(error);
		}
	}

	async function handleReorder(id: number, direction: 'up' | 'down') {
		const changes = computeReorder(sortedProjects, id, direction);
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

	async function handleDelete(project: Project) {
		loadError = '';
		try {
			await adminDeleteProject(project.id);
			await reload();
		} catch (error) {
			loadError = handleAuthError(error);
		}
	}
</script>

<AdminShell title="Admin" subtitle="Manage portfolio projects, visibility and featured order.">
	{#if loading}
		<p>Checking session…</p>
	{:else if !authenticated}
		<AdminLogin error={loginError} onSubmit={handleLogin} />
	{:else}
		<div class="admin-toolbar">
			<button type="button" class="admin-btn admin-btn--secondary" onclick={handleLogout}>
				Log out
			</button>
		</div>
		<ProjectList
			projects={sortedProjects}
			onReorder={handleReorder}
			onToggle={handleToggle}
			onDelete={handleDelete}
			onCreate={handleCreate}
			error={loadError}
		/>
	{/if}
</AdminShell>
