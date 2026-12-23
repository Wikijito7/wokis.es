import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SegmentEditor from '../SegmentEditor.svelte';

type EditableSegment = { type: 'text' | 'link'; text: string; label: string; href: string };

const mixedSegments: EditableSegment[] = [
	{ type: 'text', text: 'Hello ', label: '', href: '' },
	{ type: 'link', text: '', label: 'Kotlin', href: 'https://kotlinlang.org' }
];

function makeSegments(): EditableSegment[] {
	return mixedSegments.map((s) => ({ ...s }));
}

afterEach(() => {
	cleanup();
});

describe('SegmentEditor', () => {
	it('renders the title in an h3', () => {
		const onchange = vi.fn();
		const { container } = render(SegmentEditor, {
			props: { segments: makeSegments(), onchange, title: 'Description segments' }
		});

		const h3 = container.querySelector('h3');
		expect(h3).not.toBeNull();
		expect(h3?.textContent?.trim()).toBe('Description segments');
	});

	it('renders one .admin-row per segment', () => {
		const onchange = vi.fn();
		const { container } = render(SegmentEditor, {
			props: { segments: makeSegments(), onchange, title: 'Segments' }
		});

		expect(container.querySelectorAll('.admin-row')).toHaveLength(2);
	});

	it('renders text controls for a text segment and link controls for a link segment', () => {
		const onchange = vi.fn();
		const { container } = render(SegmentEditor, {
			props: { segments: makeSegments(), onchange, title: 'Segments' }
		});

		const rows = container.querySelectorAll('.admin-row');
		expect(rows).toHaveLength(2);

		// Row 0: text segment -> one textarea, no link inputs.
		const textRow = rows[0];
		const select0 = textRow.querySelector('select') as HTMLSelectElement;
		expect(select0).not.toBeNull();
		expect(Array.from(select0.options).map((o) => o.value)).toEqual(['text', 'link']);
		expect(select0.value).toBe('text');

		const textarea = textRow.querySelector('textarea');
		expect(textarea).not.toBeNull();
		expect(textarea?.value).toBe('Hello ');

		const textRowInputs = textRow.querySelectorAll('input');
		expect(textRowInputs).toHaveLength(0);

		// Row 1: link segment -> two text inputs (label + href), no textarea.
		const linkRow = rows[1];
		const select1 = linkRow.querySelector('select') as HTMLSelectElement;
		expect(select1).not.toBeNull();
		expect(select1.value).toBe('link');

		expect(linkRow.querySelector('textarea')).toBeNull();

		const inputs = linkRow.querySelectorAll('input');
		expect(inputs).toHaveLength(2);
		expect(inputs[0].getAttribute('placeholder')).toBe('Label');
		expect(inputs[0].value).toBe('Kotlin');
		expect(inputs[1].getAttribute('placeholder')).toBe('https://...');
		expect(inputs[1].value).toBe('https://kotlinlang.org');

		// Every row has a Remove button.
		expect(rows[0].querySelector('button')?.textContent?.trim()).toBe('Remove');
		expect(rows[1].querySelector('button')?.textContent?.trim()).toBe('Remove');
	});

	it('renders Add text and Add link buttons', () => {
		const onchange = vi.fn();
		const { container } = render(SegmentEditor, {
			props: { segments: [], onchange, title: 'Segments' }
		});

		const buttons = Array.from(container.querySelectorAll('button')).map((b) =>
			b.textContent?.trim()
		);
		expect(buttons).toContain('Add text');
		expect(buttons).toContain('Add link');
	});

	it('renders the empty state when there are no segments', () => {
		const onchange = vi.fn();
		const { container } = render(SegmentEditor, {
			props: { segments: [], onchange, title: 'Segments' }
		});

		expect(container.querySelectorAll('.admin-row')).toHaveLength(0);
		expect(container.textContent).toContain('No segments yet.');
	});

	it('Add text appends an empty text segment without mutating the input array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { getByText } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		await fireEvent.click(getByText('Add text'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed).toHaveLength(3);
		expect(passed[2]).toEqual({ type: 'text', text: '', label: '', href: '' });
		expect(passed.slice(0, 2)).toEqual(snapshot);
		// Cloned: not the same array or same item references.
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[0]);
		expect(passed[1]).not.toBe(segments[1]);
		// Input array untouched.
		expect(segments).toEqual(snapshot);
	});

	it('Add link appends an empty link segment without mutating the input array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { getByText } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		await fireEvent.click(getByText('Add link'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed).toHaveLength(3);
		expect(passed[2]).toEqual({ type: 'link', text: '', label: '', href: '' });
		expect(passed.slice(0, 2)).toEqual(snapshot);
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[0]);
		expect(segments).toEqual(snapshot);
	});

	it('Remove drops the right index without mutating the input array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const removeButtons = container.querySelectorAll('.admin-row button');
		expect(removeButtons).toHaveLength(2);

		// Remove the first row (text segment).
		await fireEvent.click(removeButtons[0]);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed).toHaveLength(1);
		expect(passed[0]).toEqual(snapshot[1]);
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[1]);
		expect(segments).toEqual(snapshot);
	});

	it('Remove on the second row drops that link segment and leaves the first intact', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const removeButtons = container.querySelectorAll('.admin-row button');
		await fireEvent.click(removeButtons[1]);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed).toHaveLength(1);
		expect(passed[0]).toEqual(snapshot[0]);
		expect(segments).toEqual(snapshot);
	});

	it('editing a text segment calls onchange with a cloned patched array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const textarea = container.querySelector('.admin-row textarea') as HTMLTextAreaElement;
		expect(textarea).not.toBeNull();

		await fireEvent.input(textarea, { target: { value: 'Updated text' } });

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed).toHaveLength(2);
		expect(passed[0]).toEqual({ type: 'text', text: 'Updated text', label: '', href: '' });
		expect(passed[1]).toEqual(snapshot[1]);
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[0]);
		expect(passed[1]).not.toBe(segments[1]);
		expect(segments).toEqual(snapshot);
	});

	it('editing a link label calls onchange with a cloned patched array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const linkRow = container.querySelectorAll('.admin-row')[1];
		const labelInput = linkRow.querySelectorAll('input')[0] as HTMLInputElement;

		await fireEvent.input(labelInput, { target: { value: 'Kotlin Docs' } });

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed[1]).toEqual({
			type: 'link',
			text: '',
			label: 'Kotlin Docs',
			href: 'https://kotlinlang.org'
		});
		expect(passed[0]).toEqual(snapshot[0]);
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[0]);
		expect(passed[1]).not.toBe(segments[1]);
		expect(segments).toEqual(snapshot);
	});

	it('editing a link href calls onchange with a cloned patched array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const linkRow = container.querySelectorAll('.admin-row')[1];
		const hrefInput = linkRow.querySelectorAll('input')[1] as HTMLInputElement;

		await fireEvent.input(hrefInput, { target: { value: 'https://example.com' } });

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed[1]).toEqual({
			type: 'link',
			text: '',
			label: 'Kotlin',
			href: 'https://example.com'
		});
		expect(passed[0]).toEqual(snapshot[0]);
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[0]);
		expect(passed[1]).not.toBe(segments[1]);
		expect(segments).toEqual(snapshot);
	});

	it('changing the select to link patches the type without mutating the input array', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const select = container.querySelector('.admin-row select') as HTMLSelectElement;
		select.value = 'link';
		await fireEvent.change(select);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed[0]).toEqual({
			type: 'link',
			text: 'Hello ',
			label: '',
			href: ''
		});
		expect(passed[1]).toEqual(snapshot[1]);
		expect(passed).not.toBe(segments);
		expect(passed[0]).not.toBe(segments[0]);
		expect(passed[1]).not.toBe(segments[1]);
		expect(segments).toEqual(snapshot);
	});

	it('changing the select from link to text patches the type and leaves input array intact', async () => {
		const onchange = vi.fn();
		const segments = makeSegments();
		const snapshot = makeSegments();
		const { container } = render(SegmentEditor, {
			props: { segments, onchange, title: 'Segments' }
		});

		const select = container.querySelectorAll('.admin-row select')[1] as HTMLSelectElement;
		select.value = 'text';
		await fireEvent.change(select);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as EditableSegment[];
		expect(passed[1]).toEqual({
			type: 'text',
			text: '',
			label: 'Kotlin',
			href: 'https://kotlinlang.org'
		});
		expect(passed[0]).toEqual(snapshot[0]);
		expect(passed).not.toBe(segments);
		expect(segments).toEqual(snapshot);
	});
});
