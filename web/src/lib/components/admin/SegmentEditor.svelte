<script lang="ts">
	type EditableSegment = { type: 'text' | 'link'; text: string; label: string; href: string };

	let {
		segments,
		onchange,
		title
	}: {
		segments: EditableSegment[];
		onchange: (s: EditableSegment[]) => void;
		title: string;
	} = $props();

	function clone(list: EditableSegment[]): EditableSegment[] {
		return list.map((s) => ({ ...s }));
	}

	function updateSegment(index: number, patch: Partial<EditableSegment>) {
		const next = clone(segments);
		next[index] = { ...next[index], ...patch };
		onchange(next);
	}

	function removeSegment(index: number) {
		onchange(clone(segments).filter((_, i) => i !== index));
	}

	function addSegment(type: 'text' | 'link') {
		onchange([...clone(segments), { type, text: '', label: '', href: '' }]);
	}
</script>

<h3>{title}</h3>

{#each segments as segment, i}
	<div class="admin-row">
		<select
			class="admin-input"
			value={segment.type}
			onchange={(e) => updateSegment(i, { type: e.currentTarget.value as 'text' | 'link' })}
		>
			<option value="text">text</option>
			<option value="link">link</option>
		</select>

		{#if segment.type === 'text'}
			<textarea
				class="admin-input admin-grow"
				value={segment.text}
				oninput={(e) => updateSegment(i, { text: e.currentTarget.value })}
			></textarea>
		{:else}
			<input
				class="admin-input admin-grow"
				type="text"
				placeholder="Label"
				value={segment.label}
				oninput={(e) => updateSegment(i, { label: e.currentTarget.value })}
			/>
			<input
				class="admin-input admin-grow"
				type="text"
				placeholder="https://..."
				value={segment.href}
				oninput={(e) => updateSegment(i, { href: e.currentTarget.value })}
			/>
		{/if}

		<button type="button" class="admin-btn admin-btn--danger" onclick={() => removeSegment(i)}>Remove</button>
	</div>
{:else}
	<p class="admin-label">No segments yet.</p>
{/each}

<div class="admin-actions">
	<button type="button" class="admin-btn admin-btn--secondary" onclick={() => addSegment('text')}>Add text</button>
	<button type="button" class="admin-btn admin-btn--secondary" onclick={() => addSegment('link')}>Add link</button>
</div>
