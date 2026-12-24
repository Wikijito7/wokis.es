<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { buildProjectPayload, toForm, type ProjectForm } from '#lib/adminLogic';
	import { getLanguages } from '#lib/api';
	import type { Language, NewProject, Project } from '#lib/types';
	import BlockEditor from './BlockEditor.svelte';
	import GalleryEditor from './GalleryEditor.svelte';
	import ImageUploader from './ImageUploader.svelte';
	import SegmentEditor from './SegmentEditor.svelte';

	let {
		project,
		onSave,
		onCancel,
		error = ''
	}: {
		project?: Project;
		onSave: (payload: NewProject) => Promise<void>;
		onCancel: () => void;
		error?: string;
	} = $props();

	const languageClassesId = $props.id();

	function emptyForm(): ProjectForm {
		return {
			slug: '',
			title: '',
			featuredTitle: '',
			description: [],
			longDescription: [],
			image: '',
			imageAlt: '',
			gallery: [],
			sections: [],
			year: '',
			languages: [],
			tags: '',
			links: [],
			visible: true,
			featured: false,
			sortOrder: 0
		};
	}

	let form = $state<ProjectForm>(untrack(() => (project ? toForm(project) : emptyForm())));
	let saving = $state(false);
	let localError = $state('');
	let registry = $state<Language[]>([]);
	let registryError = $state('');

	onMount(async () => {
		try {
			registry = await getLanguages();
		} catch {
			registryError = 'Could not load languages.';
		}
	});

	function addLanguage() {
		const first = registry[0];
		form.languages = [
			...form.languages.map((language) => ({ ...language })),
			{
				label: first?.label ?? '',
				className: first?.className ?? ('java' as Language['className']),
				color: first?.color ?? null
			}
		];
	}

	function removeLanguage(index: number) {
		form.languages = form.languages
			.map((language) => ({ ...language }))
			.filter((_, i) => i !== index);
	}

	function updateLanguageLabel(index: number, label: string) {
		form.languages = form.languages.map((language, i) =>
			i === index ? { ...language, label } : { ...language }
		);
	}

	function updateLanguageClass(index: number, className: string) {
		const match = registry.find((entry) => entry.className === className);
		form.languages = form.languages.map((language, i) =>
			i === index
				? { ...language, className, color: match ? (match.color ?? null) : language.color }
				: { ...language }
		);
	}

	function updateLanguageColor(index: number, color: string) {
		form.languages = form.languages.map((language, i) =>
			i === index ? { ...language, color: color.trim() || null } : { ...language }
		);
	}

	function addLink() {
		form.links = [...form.links.map((link) => ({ ...link })), { label: '', href: '' }];
	}

	function removeLink(index: number) {
		form.links = form.links
			.map((link) => ({ ...link }))
			.filter((_, i) => i !== index);
	}

	function updateLink(index: number, field: 'label' | 'href', value: string) {
		form.links = form.links.map((link, i) =>
			i === index ? { ...link, [field]: value } : { ...link }
		);
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		localError = '';
		try {
			await onSave(buildProjectPayload(form));
		} catch (e) {
			localError = e instanceof Error ? e.message : 'Could not save project.';
		} finally {
			saving = false;
		}
	}
</script>

<form class="admin-card admin-form" onsubmit={handleSubmit}>
	<h2>{project ? 'Edit project' : 'New project'}</h2>

	<label class="admin-label">
		Slug
		<input class="admin-input" type="text" bind:value={form.slug} />
	</label>

	<label class="admin-label">
		Title
		<input class="admin-input" type="text" bind:value={form.title} />
	</label>

	<label class="admin-label">
		Featured title
		<input class="admin-input" type="text" bind:value={form.featuredTitle} />
	</label>

	<ImageUploader value={form.image} label="Image" onchange={(path) => (form.image = path)} />

	<label class="admin-label">
		Image alt
		<input class="admin-input" type="text" bind:value={form.imageAlt} />
	</label>

	<SegmentEditor
		title="Description"
		segments={form.description}
		onchange={(segments) => (form.description = segments)}
	/>

	<SegmentEditor
		title="Long description"
		segments={form.longDescription}
		onchange={(segments) => (form.longDescription = segments)}
	/>

	<GalleryEditor images={form.gallery} onchange={(gallery) => (form.gallery = gallery)} />

	<BlockEditor blocks={form.sections} onchange={(blocks) => (form.sections = blocks)} />

	<label class="admin-label">
		Year
		<input class="admin-input" type="text" inputmode="numeric" bind:value={form.year} />
	</label>

	<label class="admin-label">
		Tags
		<input class="admin-input" type="text" bind:value={form.tags} />
	</label>

	<h3>Languages</h3>
	<p>Choose a known language or type a custom class (lowercase letters, numbers and hyphens).</p>
	<datalist id={languageClassesId}>
		{#each registry as entry (entry.className)}
			<option value={entry.className}>{entry.label}</option>
		{/each}
	</datalist>
	{#each form.languages as language, i (i)}
		<div class="admin-row">
			<label class="admin-label">
				Language label
				<input
					class="admin-input"
					type="text"
					value={language.label}
					oninput={(e) => updateLanguageLabel(i, e.currentTarget.value)}
				/>
			</label>
			<label class="admin-label">
				Class
				<input
					class="admin-input"
					type="text"
					list={languageClassesId}
					value={language.className}
					oninput={(e) => updateLanguageClass(i, e.currentTarget.value)}
					onchange={(e) => updateLanguageClass(i, e.currentTarget.value)}
				/>
			</label>
			<label class="admin-label">
				Color (optional)
				<input
					class="admin-input"
					type="text"
					placeholder="#7f8c8d"
					value={language.color ?? ''}
					oninput={(e) => updateLanguageColor(i, e.currentTarget.value)}
				/>
			</label>
			<button type="button" class="admin-btn admin-btn--secondary" onclick={() => removeLanguage(i)}>
				Remove
			</button>
		</div>
	{/each}
	<div class="admin-actions">
		<button type="button" class="admin-btn admin-btn--secondary" onclick={addLanguage}>Add language</button>
	</div>

	<h3>Links</h3>
	{#each form.links as link, i (i)}
		<div class="admin-row">
			<label class="admin-label">
				Label
				<input
					class="admin-input"
					type="text"
					value={link.label}
					oninput={(e) => updateLink(i, 'label', e.currentTarget.value)}
				/>
			</label>
			<label class="admin-label">
				Href
				<input
					class="admin-input"
					type="text"
					value={link.href}
					oninput={(e) => updateLink(i, 'href', e.currentTarget.value)}
				/>
			</label>
			<button type="button" class="admin-btn admin-btn--secondary" onclick={() => removeLink(i)}>
				Remove
			</button>
		</div>
	{/each}
	<div class="admin-actions">
		<button type="button" class="admin-btn admin-btn--secondary" onclick={addLink}>Add link</button>
	</div>

	<div class="admin-checks">
		<label class="admin-label">
			<input type="checkbox" bind:checked={form.visible} />
			Visible
		</label>
		<label class="admin-label">
			<input type="checkbox" bind:checked={form.featured} />
			Featured
		</label>
	</div>

	{#if error || localError || registryError}
		<p class="admin-error" role="alert">{localError || error || registryError}</p>
	{/if}

	<div class="admin-actions">
		<button type="submit" class="admin-btn admin-btn--primary" disabled={saving}>
			{project ? 'Save changes' : 'Create project'}
		</button>
		<button type="button" class="admin-btn admin-btn--secondary" onclick={onCancel}>Cancel</button>
	</div>
</form>
