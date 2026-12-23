<script lang="ts">
	import { ApiError, uploadImage } from '#lib/api';

	let { value, onchange, label = 'Image' }: { value: string; onchange: (path: string) => void; label?: string } = $props();

	const inputId = $props.id();

	const MAX_SIZE = 5 * 1024 * 1024;
	const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
	const ALLOWED_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'];

	let uploading = $state(false);
	let error = $state('');

	function validate(file: File): string {
		const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
		const typeAllowed = file.type ? ALLOWED_TYPES.includes(file.type) : ALLOWED_EXTENSIONS.includes(extension);
		if (!typeAllowed) {
			return 'Unsupported image type. Please use PNG, JPEG, WebP, GIF or AVIF.';
		}
		if (file.size > MAX_SIZE) {
			return 'Image is too large. The maximum size is 5MB.';
		}
		return '';
	}

	async function handleFile(file: File | null | undefined) {
		if (!file) return;
		error = '';
		const validationError = validate(file);
		if (validationError) {
			error = validationError;
			return;
		}

		uploading = true;
		try {
			const { path } = await uploadImage(file);
			onchange(path);
		} catch (err) {
			error = err instanceof ApiError && err.message ? err.message : 'Upload failed. Please try again.';
		} finally {
			uploading = false;
		}
	}

	function onFileInput(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0] ?? null;
		handleFile(file);
		input.value = '';
	}

	function onDragOver(event: DragEvent) {
		event.preventDefault();
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		handleFile(event.dataTransfer?.files?.[0] ?? null);
	}
</script>

<label class="admin-label" for={inputId}>{label}</label>
<input
	id={inputId}
	class="admin-input"
	type="text"
	value={value}
	oninput={(e) => onchange(e.currentTarget.value)}
/>

<div class="admin-uploader" role="region" aria-label="Upload image" ondragover={onDragOver} ondrop={onDrop}>
	<input
		type="file"
		accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
		disabled={uploading}
		onchange={onFileInput}
	/>
	<p>{uploading ? 'Uploading…' : 'Choose an image or drag and drop it here (max 5MB).'}</p>
</div>

{#if error}
	<p class="admin-error" role="alert">{error}</p>
{/if}

{#if value}
	<img class="admin-preview" src={value} alt="Preview" />
{/if}
