<script lang="ts">
	import type { EditableBlock, EditableSegment } from '#lib/adminLogic';
	import ImageUploader from './ImageUploader.svelte';
	import SegmentEditor from './SegmentEditor.svelte';

	let { blocks, onchange }: { blocks: EditableBlock[]; onchange: (v: EditableBlock[]) => void } = $props();

	type BlockType = EditableBlock['type'];

	function cloneBlocks(list: EditableBlock[]): EditableBlock[] {
		return list.map((block) => {
			if (block.type === 'paragraph') {
				return { ...block, segments: block.segments.map((segment: EditableSegment) => ({ ...segment })) };
			}
			return { ...block };
		});
	}

	function emptyBlock(type: BlockType): EditableBlock {
		switch (type) {
			case 'heading':
				return { type: 'heading', text: '' };
			case 'paragraph':
				return { type: 'paragraph', segments: [] };
			case 'image':
				return { type: 'image', image: '', alt: '', caption: '' };
			case 'quote':
				return { type: 'quote', text: '', attribution: '' };
		}
	}

	function update(i: number, patch: Partial<EditableBlock>) {
		const next = cloneBlocks(blocks);
		next[i] = { ...next[i], ...patch } as EditableBlock;
		onchange(next);
	}

	function changeType(i: number, type: BlockType) {
		const next = cloneBlocks(blocks);
		next[i] = emptyBlock(type);
		onchange(next);
	}

	function remove(i: number) {
		onchange(cloneBlocks(blocks).filter((_, index) => index !== i));
	}

	function move(i: number, direction: -1 | 1) {
		const target = i + direction;
		if (target < 0 || target >= blocks.length) return;
		const next = cloneBlocks(blocks);
		const [moved] = next.splice(i, 1);
		next.splice(target, 0, moved);
		onchange(next);
	}

	function add(type: BlockType) {
		onchange([...cloneBlocks(blocks), emptyBlock(type)]);
	}
</script>

<h3>Content sections</h3>

{#each blocks as block, i}
	<div class="admin-row">
		<select
			class="admin-input"
			value={block.type}
			onchange={(e) => changeType(i, e.currentTarget.value as BlockType)}
		>
			<option value="heading">heading</option>
			<option value="paragraph">paragraph</option>
			<option value="image">image</option>
			<option value="quote">quote</option>
		</select>

		{#if block.type === 'heading'}
			<input
				class="admin-input admin-grow"
				type="text"
				placeholder="Heading"
				value={block.text}
				oninput={(e) => update(i, { text: e.currentTarget.value })}
			/>
		{:else if block.type === 'quote'}
			<input
				class="admin-input admin-grow"
				type="text"
				placeholder="Quote"
				value={block.text}
				oninput={(e) => update(i, { text: e.currentTarget.value })}
			/>
			<input
				class="admin-input admin-grow"
				type="text"
				placeholder="Attribution"
				value={block.attribution}
				oninput={(e) => update(i, { attribution: e.currentTarget.value })}
			/>
		{:else if block.type === 'paragraph'}
			<div class="admin-grow">
				<SegmentEditor
					title="Paragraph"
					segments={block.segments}
					onchange={(s) => update(i, { segments: s })}
				/>
			</div>
		{:else if block.type === 'image'}
			<div class="admin-grow">
				<ImageUploader
					value={block.image}
					label="Section image"
					onchange={(path) => update(i, { image: path })}
				/>
				<input
					class="admin-input"
					type="text"
					placeholder="Alt text"
					value={block.alt}
					oninput={(e) => update(i, { alt: e.currentTarget.value })}
				/>
				<input
					class="admin-input"
					type="text"
					placeholder="Caption"
					value={block.caption}
					oninput={(e) => update(i, { caption: e.currentTarget.value })}
				/>
			</div>
		{/if}

		<button type="button" class="admin-btn admin-btn--danger" onclick={() => remove(i)}>Remove</button>
		<button type="button" class="admin-btn admin-btn--secondary" disabled={i === 0} onclick={() => move(i, -1)}>
			Move up
		</button>
		<button
			type="button"
			class="admin-btn admin-btn--secondary"
			disabled={i === blocks.length - 1}
			onclick={() => move(i, 1)}
		>
			Move down
		</button>
	</div>
{:else}
	<p class="admin-label">No content sections yet.</p>
{/each}

<div class="admin-actions">
	<button type="button" class="admin-btn admin-btn--secondary" onclick={() => add('heading')}>Add heading</button>
	<button type="button" class="admin-btn admin-btn--secondary" onclick={() => add('paragraph')}>Add paragraph</button>
	<button type="button" class="admin-btn admin-btn--secondary" onclick={() => add('image')}>Add image</button>
	<button type="button" class="admin-btn admin-btn--secondary" onclick={() => add('quote')}>Add quote</button>
</div>
