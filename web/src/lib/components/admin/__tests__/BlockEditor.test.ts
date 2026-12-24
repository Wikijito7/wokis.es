import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/api', () => {
	class ApiError extends Error {
		status: number;
		constructor(status: number, message: string) {
			super(message);
			this.status = status;
		}
	}
	return {
		ApiError,
		uploadImage: vi.fn()
	};
});

import type { EditableBlock } from '#lib/adminLogic';
import BlockEditor from '../BlockEditor.svelte';

type Block = EditableBlock;

function snapshot<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

function makeMixedBlocks(): Block[] {
	return [
		{ type: 'heading', text: 'Intro' },
		{
			type: 'paragraph',
			segments: [
				{ type: 'text', text: 'Hello ', label: '', href: '' },
				{ type: 'link', text: '', label: 'Kotlin', href: 'https://kotlinlang.org' }
			]
		},
		{ type: 'image', image: '/api/uploads/a.png', alt: 'Alt A', caption: 'Caption A' },
		{ type: 'quote', text: 'Stay hungry', attribution: 'Steve Jobs' }
	];
}

function topRows(container: HTMLElement): HTMLElement[] {
	return Array.from(container.children).filter(
		(el): el is HTMLElement => el.classList.contains('admin-row')
	);
}

function directButtons(row: HTMLElement): HTMLButtonElement[] {
	return Array.from(row.children).filter(
		(el): el is HTMLButtonElement => el.tagName === 'BUTTON'
	);
}

function buttonByText(buttons: HTMLButtonElement[], text: string): HTMLButtonElement {
	const match = buttons.find((button) => button.textContent?.trim() === text);
	if (!match) throw new Error(`Button not found: ${text}`);
	return match;
}

afterEach(() => {
	cleanup();
});

describe('BlockEditor', () => {
	it('renders the Content sections heading and the empty state', () => {
		const onchange = vi.fn();
		const { container } = render(BlockEditor, {
			props: { blocks: [], onchange }
		});

		expect(container.querySelector('h3')?.textContent?.trim()).toBe('Content sections');
		expect(container.textContent).toContain('No content sections yet.');
		expect(topRows(container)).toHaveLength(0);
	});

	it('renders one top-level .admin-row per block', () => {
		const onchange = vi.fn();
		const blocks = makeMixedBlocks();
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		expect(topRows(container)).toHaveLength(4);
	});

	it('renders the footer Add buttons', () => {
		const onchange = vi.fn();
		const { container } = render(BlockEditor, {
			props: { blocks: [], onchange }
		});

		const labels = Array.from(container.querySelectorAll('.admin-actions button')).map((b) =>
			b.textContent?.trim()
		);
		expect(labels).toEqual(['Add heading', 'Add paragraph', 'Add image', 'Add quote']);
	});

	it('Add heading appends an empty heading block without mutating the input array', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [{ type: 'heading', text: 'Existing' }];
		const before = snapshot(blocks);
		const { getByText } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		await fireEvent.click(getByText('Add heading'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toHaveLength(2);
		expect(passed[0]).toEqual(before[0]);
		expect(passed[1]).toEqual({ type: 'heading', text: '' });
		expect(passed).not.toBe(blocks);
		expect(passed[0]).not.toBe(blocks[0]);
		expect(blocks).toEqual(before);
	});

	it('Add paragraph appends an empty paragraph block without mutating the input array', async () => {
		const onchange = vi.fn();
		const blocks = makeMixedBlocks();
		const before = snapshot(blocks);
		const { getByText } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		await fireEvent.click(getByText('Add paragraph'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toHaveLength(before.length + 1);
		expect(passed.slice(0, before.length)).toEqual(before);
		expect(passed[passed.length - 1]).toEqual({ type: 'paragraph', segments: [] });
		expect(passed).not.toBe(blocks);
		expect(passed[0]).not.toBe(blocks[0]);
		expect(passed[1].type === 'paragraph' && blocks[1].type === 'paragraph').toBe(true);
		expect(passed[1]).not.toBe(blocks[1]);
		expect(blocks).toEqual(before);
	});

	it('Add image appends an empty image block without mutating the input array', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [{ type: 'quote', text: 'Q', attribution: 'A' }];
		const before = snapshot(blocks);
		const { getByText } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		await fireEvent.click(getByText('Add image'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toHaveLength(2);
		expect(passed[0]).toEqual(before[0]);
		expect(passed[1]).toEqual({ type: 'image', image: '', alt: '', caption: '' });
		expect(passed).not.toBe(blocks);
		expect(passed[0]).not.toBe(blocks[0]);
		expect(blocks).toEqual(before);
	});

	it('Add quote appends an empty quote block without mutating the input array', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [{ type: 'image', image: '/a.png', alt: 'a', caption: 'c' }];
		const before = snapshot(blocks);
		const { getByText } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		await fireEvent.click(getByText('Add quote'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toHaveLength(2);
		expect(passed[0]).toEqual(before[0]);
		expect(passed[1]).toEqual({ type: 'quote', text: '', attribution: '' });
		expect(passed).not.toBe(blocks);
		expect(passed[0]).not.toBe(blocks[0]);
		expect(blocks).toEqual(before);
	});

	it('changing a heading select to quote resets that block to an empty quote and clones the rest', async () => {
		const onchange = vi.fn();
		const blocks = makeMixedBlocks();
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const row = topRows(container)[0];
		const select = row.querySelector('select') as HTMLSelectElement;
		expect(Array.from(select.options).map((o) => o.value)).toEqual([
			'heading',
			'paragraph',
			'image',
			'quote'
		]);
		select.value = 'quote';
		await fireEvent.change(select);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toHaveLength(before.length);
		expect(passed[0]).toEqual({ type: 'quote', text: '', attribution: '' });
		expect(passed.slice(1)).toEqual(before.slice(1));
		expect(passed).not.toBe(blocks);
		for (let i = 0; i < before.length; i++) {
			expect(passed[i]).not.toBe(blocks[i]);
		}
		expect(blocks).toEqual(before);
	});

	it('changing selects resets blocks to the empty paragraph, image and heading shapes', async () => {
		const targets: Array<{ from: Block; to: 'paragraph' | 'image' | 'heading'; expected: Block }> = [
			{
				from: { type: 'heading', text: 'T' },
				to: 'paragraph',
				expected: { type: 'paragraph', segments: [] }
			},
			{
				from: { type: 'quote', text: 'Q', attribution: 'A' },
				to: 'image',
				expected: { type: 'image', image: '', alt: '', caption: '' }
			},
			{
				from: { type: 'image', image: '/x.png', alt: 'x', caption: 'c' },
				to: 'heading',
				expected: { type: 'heading', text: '' }
			}
		];

		for (const { from, to, expected } of targets) {
			const onchange = vi.fn();
			const blocks: Block[] = [from, { type: 'heading', text: 'Keep' }];
			const before = snapshot(blocks);
			const { container } = render(BlockEditor, {
				props: { blocks, onchange }
			});

			const select = topRows(container)[0].querySelector('select') as HTMLSelectElement;
			select.value = to;
			await fireEvent.change(select);

			expect(onchange).toHaveBeenCalledTimes(1);
			const passed = onchange.mock.calls[0][0] as Block[];
			expect(passed[0]).toEqual(expected);
			expect(passed[1]).toEqual(before[1]);
			expect(passed).not.toBe(blocks);
			expect(passed[0]).not.toBe(blocks[0]);
			expect(passed[1]).not.toBe(blocks[1]);
			expect(blocks).toEqual(before);

			cleanup();
		}
	});

	it('editing heading text calls onchange with a cloned patched array', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{ type: 'heading', text: 'Old' },
			{ type: 'heading', text: 'Second' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const row = topRows(container)[0];
		const input = row.querySelector('input[placeholder="Heading"]') as HTMLInputElement;
		expect(input).not.toBeNull();
		expect(input.value).toBe('Old');

		await fireEvent.input(input, { target: { value: 'New heading' } });

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed[0]).toEqual({ type: 'heading', text: 'New heading' });
		expect(passed[1]).toEqual(before[1]);
		expect(passed).not.toBe(blocks);
		expect(passed[0]).not.toBe(blocks[0]);
		expect(passed[1]).not.toBe(blocks[1]);
		expect(blocks).toEqual(before);
	});

	it('editing quote text and attribution calls onchange with cloned patched arrays', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{ type: 'quote', text: 'Old text', attribution: 'Old author' },
			{ type: 'quote', text: 'Other', attribution: 'Someone' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const row = topRows(container)[0];
		const quoteInput = row.querySelector('input[placeholder="Quote"]') as HTMLInputElement;
		const attributionInput = row.querySelector('input[placeholder="Attribution"]') as HTMLInputElement;
		expect(quoteInput.value).toBe('Old text');
		expect(attributionInput.value).toBe('Old author');

		await fireEvent.input(quoteInput, { target: { value: 'New text' } });
		expect(onchange).toHaveBeenCalledTimes(1);
		const afterText = onchange.mock.calls[0][0] as Block[];
		expect(afterText[0]).toEqual({ type: 'quote', text: 'New text', attribution: 'Old author' });
		expect(afterText[1]).toEqual(before[1]);
		expect(afterText).not.toBe(blocks);
		expect(afterText[0]).not.toBe(blocks[0]);
		expect(afterText[1]).not.toBe(blocks[1]);
		expect(blocks).toEqual(before);

		await fireEvent.input(attributionInput, { target: { value: 'New author' } });
		expect(onchange).toHaveBeenCalledTimes(2);
		const afterAttribution = onchange.mock.calls[1][0] as Block[];
		expect(afterAttribution[0]).toEqual({
			type: 'quote',
			text: 'Old text',
			attribution: 'New author'
		});
		expect(afterAttribution[1]).toEqual(before[1]);
		expect(afterAttribution).not.toBe(blocks);
		expect(blocks).toEqual(before);
	});

	it('editing image alt and caption calls onchange with cloned patched arrays', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{ type: 'image', image: '/api/uploads/a.png', alt: 'Old alt', caption: 'Old caption' },
			{ type: 'heading', text: 'Keep' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const row = topRows(container)[0];
		const altInput = row.querySelector('input[placeholder="Alt text"]') as HTMLInputElement;
		const captionInput = row.querySelector('input[placeholder="Caption"]') as HTMLInputElement;
		expect(altInput.value).toBe('Old alt');
		expect(captionInput.value).toBe('Old caption');

		await fireEvent.input(altInput, { target: { value: 'New alt' } });
		expect(onchange).toHaveBeenCalledTimes(1);
		const afterAlt = onchange.mock.calls[0][0] as Block[];
		expect(afterAlt[0]).toEqual({
			type: 'image',
			image: '/api/uploads/a.png',
			alt: 'New alt',
			caption: 'Old caption'
		});
		expect(afterAlt[1]).toEqual(before[1]);
		expect(afterAlt).not.toBe(blocks);
		expect(afterAlt[0]).not.toBe(blocks[0]);
		expect(afterAlt[1]).not.toBe(blocks[1]);
		expect(blocks).toEqual(before);

		await fireEvent.input(captionInput, { target: { value: 'New caption' } });
		expect(onchange).toHaveBeenCalledTimes(2);
		const afterCaption = onchange.mock.calls[1][0] as Block[];
		expect(afterCaption[0]).toEqual({
			type: 'image',
			image: '/api/uploads/a.png',
			alt: 'Old alt',
			caption: 'New caption'
		});
		expect(afterCaption[1]).toEqual(before[1]);
		expect(afterCaption).not.toBe(blocks);
		expect(blocks).toEqual(before);
	});

	it('editing paragraph via SegmentEditor calls onchange with cloned patched blocks and segments', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{
				type: 'paragraph',
				segments: [{ type: 'text', text: 'Hello', label: '', href: '' }]
			},
			{ type: 'heading', text: 'Keep' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const row = topRows(container)[0];
		const addText = within(row).getByText('Add text');
		await fireEvent.click(addText);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		const paragraph = passed[0];
		expect(paragraph.type).toBe('paragraph');
		if (paragraph.type !== 'paragraph' || blocks[0].type !== 'paragraph') {
			throw new Error('Expected paragraph blocks');
		}
		expect(paragraph.segments).toEqual([
			{ type: 'text', text: 'Hello', label: '', href: '' },
			{ type: 'text', text: '', label: '', href: '' }
		]);
		expect(passed[1]).toEqual(before[1]);
		expect(passed).not.toBe(blocks);
		expect(passed[0]).not.toBe(blocks[0]);
		expect(paragraph.segments).not.toBe(blocks[0].segments);
		expect(paragraph.segments[0]).not.toBe(blocks[0].segments[0]);
		expect(passed[1]).not.toBe(blocks[1]);
		expect(blocks).toEqual(before);
	});

	it('Remove drops the right index and clones the remaining blocks', async () => {
		const onchange = vi.fn();
		const blocks = makeMixedBlocks();
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const rows = topRows(container);
		expect(rows).toHaveLength(4);
		const removeButtons = rows.map((row) => buttonByText(directButtons(row), 'Remove'));

		await fireEvent.click(removeButtons[1]);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toHaveLength(3);
		expect(passed).toEqual([before[0], before[2], before[3]]);
		expect(passed).not.toBe(blocks);
		for (let i = 0; i < passed.length; i++) {
			expect(passed[i]).not.toBe(blocks[i]);
		}
		expect(blocks).toEqual(before);
	});

	it('Move up swaps a block with the previous one and is disabled at the top', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{ type: 'heading', text: 'A' },
			{ type: 'heading', text: 'B' },
			{ type: 'heading', text: 'C' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const rows = topRows(container);
		const moveUps = rows.map((row) => buttonByText(directButtons(row), 'Move up'));

		expect(moveUps[0].disabled).toBe(true);
		expect(moveUps[1].disabled).toBe(false);
		expect(moveUps[2].disabled).toBe(false);

		await fireEvent.click(moveUps[1]);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toEqual([before[1], before[0], before[2]]);
		expect(passed).not.toBe(blocks);
		for (let i = 0; i < passed.length; i++) {
			expect(passed[i]).not.toBe(blocks[i]);
		}
		expect(blocks).toEqual(before);

		await fireEvent.click(moveUps[0]);
		expect(onchange).toHaveBeenCalledTimes(1);
	});

	it('Move down swaps a block with the next one and is disabled at the bottom', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{ type: 'heading', text: 'A' },
			{ type: 'heading', text: 'B' },
			{ type: 'heading', text: 'C' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, {
			props: { blocks, onchange }
		});

		const rows = topRows(container);
		const moveDowns = rows.map((row) => buttonByText(directButtons(row), 'Move down'));

		expect(moveDowns[0].disabled).toBe(false);
		expect(moveDowns[1].disabled).toBe(false);
		expect(moveDowns[2].disabled).toBe(true);

		await fireEvent.click(moveDowns[0]);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toEqual([before[1], before[0], before[2]]);
		expect(passed).not.toBe(blocks);
		for (let i = 0; i < passed.length; i++) {
			expect(passed[i]).not.toBe(blocks[i]);
		}
		expect(blocks).toEqual(before);

		await fireEvent.click(moveDowns[2]);
		expect(onchange).toHaveBeenCalledTimes(1);
	});

	it('Move up on a later block swaps correctly without mutating the input array', async () => {
		const onchange = vi.fn();
		const blocks: Block[] = [
			{ type: 'heading', text: 'A' },
			{ type: 'heading', text: 'B' },
			{ type: 'heading', text: 'C' }
		];
		const before = snapshot(blocks);
		const { container } = render(BlockEditor, { props: { blocks, onchange } });

		const lastButtons = directButtons(topRows(container)[2]);
		await fireEvent.click(buttonByText(lastButtons, 'Move up'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as Block[];
		expect(passed).toEqual([before[0], before[2], before[1]]);
		expect(passed).not.toBe(blocks);
		expect(passed[1]).not.toBe(blocks[2]);
		expect(passed[2]).not.toBe(blocks[1]);
		expect(blocks).toEqual(before);
	});
});
