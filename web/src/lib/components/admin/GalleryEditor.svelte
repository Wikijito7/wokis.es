<script lang="ts">
	import { uploadImage } from '#lib/api';
	import ImageUploader from './ImageUploader.svelte';

	type GalleryEntry = { image: string; alt: string };

	let { images, onchange }: { images: GalleryEntry[]; onchange: (v: GalleryEntry[]) => void } = $props();

	const MAX_SIZE = 5 * 1024 * 1024;
	const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
	const ALLOWED_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'];

	let uploading = $state(false);
	let uploadingCount = $state(0);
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

	function joinErrors(messages: string[]): string {
		return [...new Set(messages)].join(' ');
	}

	async function processFiles(files: File[]) {
		if (uploading || files.length === 0) return;

		error = '';
		const valid: File[] = [];
		const messages: string[] = [];
		for (const file of files) {
			const validationError = validate(file);
			if (validationError) {
				messages.push(validationError);
			} else {
				valid.push(file);
			}
		}

		if (valid.length === 0) {
			error = joinErrors(messages);
			return;
		}

		uploading = true;
		uploadingCount = valid.length;
		try {
			const paths: string[] = [];
			for (const file of valid) {
				try {
					const { path } = await uploadImage(file);
					paths.push(path);
				} catch {
					messages.push('Upload failed. Please try again.');
				}
			}
			if (paths.length > 0) {
				onchange([
					...images.map((entry) => ({ ...entry })),
					...paths.map((path) => ({ image: path, alt: '' }))
				]);
			}
			error = joinErrors(messages);
		} finally {
			uploading = false;
			uploadingCount = 0;
		}
	}

	function onFileInput(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const files = Array.from(input.files ?? []);
		input.value = '';
		void processFiles(files);
	}

	function onDragOver(event: DragEvent) {
		event.preventDefault();
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		if (uploading) return;
		void processFiles(Array.from(event.dataTransfer?.files ?? []));
	}

	function update(i: number, field: keyof GalleryEntry, value: string) {
		onchange(images.map((entry, index) => (index === i ? { ...entry, [field]: value } : { ...entry })));
	}

	function add() {
		onchange([...images.map((entry) => ({ ...entry })), { image: '', alt: '' }]);
	}

	function remove(i: number) {
		onchange(images.map((entry) => ({ ...entry })).filter((_, index) => index !== i));
	}
</script>

<h3>Gallery</h3>

<div
	class="admin-uploader admin-gallery-drop"
	role="region"
	aria-label="Upload gallery images"
	ondragover={onDragOver}
	ondrop={onDrop}
>
	<input
		type="file"
		multiple
		accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
		disabled={uploading}
		onchange={onFileInput}
	/>
	<p>
		{uploading
			? `Uploading ${uploadingCount} ${uploadingCount === 1 ? 'image' : 'images'}…`
			: 'Choose images or drag and drop them here (max 5MB each).'}
	</p>
</div>

{#if error}
	<p class="admin-error" role="alert">{error}</p>
{/if}

{#each images as entry, i (i)}
	<div class="admin-row">
		<ImageUploader value={entry.image} label={'Gallery image ' + (i + 1)} onchange={(path) => update(i, 'image', path)} />
		<label class="admin-label">
			Alt
			<input class="admin-input" value={entry.alt} oninput={(e) => update(i, 'alt', e.currentTarget.value)} />
		</label>
		<button type="button" class="admin-btn admin-btn--danger" onclick={() => remove(i)}>Remove</button>
	</div>
{/each}

<div class="admin-actions">
	<button type="button" class="admin-btn admin-btn--secondary" onclick={add}>Add image</button>
</div>
