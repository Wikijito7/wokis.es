import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
		getLanguages: vi.fn(),
		uploadImage: vi.fn(),
		adminCreateProject: vi.fn(),
		adminUpdateProject: vi.fn()
	};
});

import { getLanguages, uploadImage } from '#lib/api';
import type { Language, NewProject, Project } from '#lib/types';
import ProjectEditor from '../ProjectEditor.svelte';

const mockGetLanguages = vi.mocked(getLanguages);
const mockUploadImage = vi.mocked(uploadImage);

const registry: Language[] = [
	{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
	{ label: 'TypeScript', className: 'typescript', color: '#3178c6' },
	{ label: 'Java', className: 'java', color: '#b07219' },
	{ label: 'Python', className: 'python', color: '#306998' },
	{ label: 'JavaScript', className: 'javascript', color: '#f1e05a' },
	{ label: 'SASS', className: 'sass', color: '#c6538c' },
	{ label: 'C++', className: 'cpp', color: '#f34b7d' }
];

function makeProject(overrides: Partial<Project> = {}): Project {
	return {
		id: 7,
		slug: 'wokis',
		title: 'Wokis',
		featuredTitle: null,
		description: [{ type: 'text', text: 'A project' }],
		longDescription: [],
		image: '/images/wokis.png',
		imageAlt: 'Wokis screenshot',
		gallery: [],
		sections: [],
		year: 2024,
		languages: [{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' }],
		tags: ['kotlin'],
		links: [],
		visible: true,
		featured: false,
		sortOrder: 0,
		...overrides
	};
}

function renderEditor(overrides: Partial<Project> = {}) {
	const project = makeProject(overrides);
	const onSave = vi.fn<(payload: NewProject) => Promise<void>>().mockResolvedValue(undefined);
	const onCancel = vi.fn();
	const result = render(ProjectEditor, {
		props: { project, onSave, onCancel }
	});
	return { ...result, project, onSave, onCancel };
}

function classInputs(container: HTMLElement): HTMLInputElement[] {
	return Array.from(container.querySelectorAll<HTMLInputElement>('input.admin-input[list]'));
}

function languageRow(input: HTMLInputElement): HTMLElement {
	const row = input.closest<HTMLElement>('.admin-row');
	if (!row) throw new Error('language row not found');
	return row;
}

async function waitForRegistry(container: HTMLElement) {
	await waitFor(() => {
		const datalist = container.querySelector('datalist');
		expect(datalist).not.toBeNull();
		expect(datalist!.querySelectorAll('option')).toHaveLength(registry.length);
	});
}

async function changeClassInput(input: HTMLInputElement, value: string) {
	await fireEvent.input(input, { target: { value } });
	await fireEvent.change(input, { target: { value } });
}

async function submitForm(container: HTMLElement, onSave: ReturnType<typeof vi.fn>) {
	const form = container.querySelector('form');
	if (!form) throw new Error('form not found');
	await fireEvent.submit(form);
	await waitFor(() => {
		expect(onSave).toHaveBeenCalledTimes(1);
	});
	return onSave.mock.calls[0][0] as NewProject;
}

beforeEach(() => {
	mockGetLanguages.mockReset();
	mockGetLanguages.mockResolvedValue(registry);
	mockUploadImage.mockReset();
});

afterEach(() => {
	cleanup();
});

describe('ProjectEditor', () => {
	it('renders a datalist with every registry entry and binds Class to a free-text input', async () => {
		const { container, getByLabelText } = renderEditor();
		await waitForRegistry(container);

		const input = getByLabelText('Class') as HTMLInputElement;
		expect(input.tagName).toBe('INPUT');
		expect(input.type).toBe('text');
		expect(input.value).toBe('kotlin');

		const listId = input.getAttribute('list');
		expect(listId).toBeTruthy();
		const datalist = Array.from(container.querySelectorAll('datalist')).find(
			(element) => element.id === listId
		);
		expect(datalist).toBeDefined();

		const options = Array.from(datalist!.querySelectorAll('option'));
		expect(options.map((option) => option.value)).toEqual(
			registry.map((entry) => entry.className)
		);
		expect(options.map((option) => option.textContent?.trim())).toEqual(
			registry.map((entry) => entry.label)
		);

		expect(languageRow(input).querySelector('select')).toBeNull();
	});

	it('typing a custom class and saving includes className "ruby" in the language payload', async () => {
		const { container, getByLabelText, onSave } = renderEditor();
		await waitForRegistry(container);

		const input = getByLabelText('Class') as HTMLInputElement;
		await changeClassInput(input, 'ruby');

		const payload = await submitForm(container, onSave);
		expect(payload.languages).toHaveLength(1);
		expect(payload.languages[0].label).toBe('Kotlin');
		expect(payload.languages[0].className).toBe('ruby');
		expect(payload.languages[0].color).toBe('#A97BFF');
	});

	it('displays and edits a stored non-registry className on edit-open', async () => {
		const { container, getByLabelText, onSave } = renderEditor({
			languages: [{ label: 'Zig', className: 'zig', color: null }]
		});
		await waitForRegistry(container);

		const input = getByLabelText('Class') as HTMLInputElement;
		expect(input.value).toBe('zig');
		expect(languageRow(input).querySelector('select')).toBeNull();

		await changeClassInput(input, 'rust');
		const payload = await submitForm(container, onSave);
		expect(payload.languages).toEqual([
			expect.objectContaining({ label: 'Zig', className: 'rust' })
		]);
	});

	it('switching a custom class to a registry entry applies that registry entry color on save', async () => {
		const { container, getByLabelText, onSave } = renderEditor({
			languages: [{ label: 'Runtime', className: 'zig', color: null }]
		});
		await waitForRegistry(container);

		const input = getByLabelText('Class') as HTMLInputElement;
		await changeClassInput(input, 'python');

		const payload = await submitForm(container, onSave);
		expect(payload.languages).toEqual([
			{ label: 'Runtime', className: 'python', color: '#306998' }
		]);
	});

	it('label and Color inputs still edit the language and are reflected in the saved payload', async () => {
		const { container, getByLabelText, onSave } = renderEditor();
		await waitForRegistry(container);

		const labelInput = getByLabelText('Language label') as HTMLInputElement;
		const colorInput = getByLabelText('Color (optional)') as HTMLInputElement;
		expect(labelInput.value).toBe('Kotlin');
		expect(colorInput.value).toBe('#A97BFF');

		await fireEvent.input(labelInput, { target: { value: 'Kotlin JVM' } });
		await fireEvent.input(colorInput, { target: { value: '#123456' } });

		const payload = await submitForm(container, onSave);
		expect(payload.languages).toEqual([
			{ label: 'Kotlin JVM', className: 'kotlin', color: '#123456' }
		]);
	});

	it('Add language appends an entry seeded from the first registry entry and keeps it in the payload', async () => {
		const { container, getByText, onSave } = renderEditor();
		await waitForRegistry(container);

		await fireEvent.click(getByText('Add language'));

		const inputs = classInputs(container);
		expect(inputs).toHaveLength(2);
		expect(inputs[1].value).toBe('kotlin');
		const newRow = languageRow(inputs[1]);
		expect(
			(within(newRow).getByLabelText('Language label') as HTMLInputElement).value
		).toBe('Kotlin');
		expect(
			(within(newRow).getByLabelText('Color (optional)') as HTMLInputElement).value
		).toBe('#A97BFF');

		const payload = await submitForm(container, onSave);
		expect(payload.languages).toEqual([
			{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
			{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' }
		]);
	});

	it('Remove drops the right language row and removes it from the saved payload', async () => {
		const { container, onSave } = renderEditor({
			languages: [
				{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
				{ label: 'Python', className: 'python', color: '#306998' }
			]
		});
		await waitForRegistry(container);

		const inputs = classInputs(container);
		expect(inputs).toHaveLength(2);
		const removeButton = within(languageRow(inputs[0])).getByText('Remove');
		await fireEvent.click(removeButton);

		const remaining = classInputs(container);
		expect(remaining).toHaveLength(1);
		expect(remaining[0].value).toBe('python');

		const payload = await submitForm(container, onSave);
		expect(payload.languages).toEqual([
			{ label: 'Python', className: 'python', color: '#306998' }
		]);
	});
});
