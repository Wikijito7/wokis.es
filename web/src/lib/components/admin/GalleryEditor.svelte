<script lang="ts">
	import ImageUploader from './ImageUploader.svelte';

	type GalleryEntry = { image: string; alt: string };

	let { images, onchange }: { images: GalleryEntry[]; onchange: (v: GalleryEntry[]) => void } = $props();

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
