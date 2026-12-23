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
		uploadImage: vi.fn()
	};
});

import { ApiError, uploadImage } from '#lib/api';
import ImageUploader from '../ImageUploader.svelte';

const mockUploadImage = vi.mocked(uploadImage);

function makeFile(name: string, type: string, size = 1024): File {
	const file = new File(['x'], name, { type });
	Object.defineProperty(file, 'size', { value: size });
	return file;
}

function dropFile(zone: Element, file: File) {
	return fireEvent.drop(zone, {
		dataTransfer: { files: [file] }
	});
}

function selectFile(input: HTMLInputElement, file: File) {
	Object.defineProperty(input, 'files', {
		configurable: true,
		value: [file]
	});
	return fireEvent.change(input);
}

beforeEach(() => {
	mockUploadImage.mockReset();
});

afterEach(() => {
	cleanup();
});

describe('ImageUploader', () => {
	it('renders a preview image with src=value and alt="Preview" when value is set', () => {
		const { container } = render(ImageUploader, {
			props: { value: '/api/uploads/abc.png', onchange: vi.fn() }
		});

		const img = container.querySelector<HTMLImageElement>('img.admin-preview');
		expect(img).not.toBeNull();
		expect(img?.getAttribute('src')).toBe('/api/uploads/abc.png');
		expect(img?.getAttribute('alt')).toBe('Preview');
	});

	it('renders no preview when value is empty', () => {
		const { container } = render(ImageUploader, {
			props: { value: '', onchange: vi.fn() }
		});

		expect(container.querySelector('img.admin-preview')).toBeNull();
	});

	it('calls onchange with the typed value when the path input changes', async () => {
		const onchange = vi.fn();
		const { getByLabelText } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const input = getByLabelText('Image') as HTMLInputElement;
		expect(input).not.toBeNull();
		expect(input.type).toBe('text');
		await fireEvent.input(input, { target: { value: '/api/uploads/typed.png' } });

		expect(onchange).toHaveBeenCalledWith('/api/uploads/typed.png');
	});

	it('uploads a valid PNG file and calls onchange with the returned path', async () => {
		mockUploadImage.mockResolvedValue({ path: '/api/uploads/uuid.png' });
		const onchange = vi.fn();
		const { container } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const file = makeFile('photo.png', 'image/png');
		const input = container.querySelector<HTMLInputElement>('input[type="file"]');
		expect(input).not.toBeNull();
		await selectFile(input!, file);

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledWith('/api/uploads/uuid.png');
		});
		expect(mockUploadImage).toHaveBeenCalledTimes(1);
		expect(mockUploadImage.mock.calls[0][0]).toBeInstanceOf(File);
		expect(mockUploadImage.mock.calls[0][0].name).toBe('photo.png');
	});

	it('uploads a valid PNG file dropped on the drop zone', async () => {
		mockUploadImage.mockResolvedValue({ path: '/api/uploads/dropped.png' });
		const onchange = vi.fn();
		const { container } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const zone = container.querySelector('.admin-uploader');
		expect(zone).not.toBeNull();
		const file = makeFile('drop.png', 'image/png');
		await dropFile(zone!, file);

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledWith('/api/uploads/dropped.png');
		});
		expect(mockUploadImage).toHaveBeenCalledTimes(1);
		expect(mockUploadImage.mock.calls[0][0].name).toBe('drop.png');
	});

	it('shows "Uploading…" while the upload is pending and clears it afterwards', async () => {
		let resolveUpload!: (value: { path: string }) => void;
		const pending = new Promise<{ path: string }>((resolve) => {
			resolveUpload = resolve;
		});
		mockUploadImage.mockReturnValue(pending);
		const onchange = vi.fn();
		const { container, getByText } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const input = container.querySelector<HTMLInputElement>('input[type="file"]');
		await selectFile(input!, makeFile('pending.png', 'image/png'));

		expect(getByText('Uploading…')).not.toBeNull();
		expect(input!.disabled).toBe(true);

		resolveUpload({ path: '/api/uploads/pending.png' });

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledWith('/api/uploads/pending.png');
		});
		await waitFor(() => {
			expect(container.textContent).not.toContain('Uploading…');
		});
	});

	it('shows an error and does not upload when the file type is rejected', async () => {
		const onchange = vi.fn();
		const { container } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const input = container.querySelector<HTMLInputElement>('input[type="file"]');
		await selectFile(input!, makeFile('notes.txt', 'text/plain'));

		const error = container.querySelector('.admin-error');
		expect(error).not.toBeNull();
		expect(error?.textContent).toContain('Unsupported image type');
		expect(mockUploadImage).not.toHaveBeenCalled();
		expect(onchange).not.toHaveBeenCalled();
	});

	it('shows an error and does not upload when the file exceeds 5MB', async () => {
		const onchange = vi.fn();
		const { container } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const input = container.querySelector<HTMLInputElement>('input[type="file"]');
		const bigFile = makeFile('huge.png', 'image/png', 5 * 1024 * 1024 + 1);
		await selectFile(input!, bigFile);

		const error = container.querySelector('.admin-error');
		expect(error).not.toBeNull();
		expect(error?.textContent).toContain('5MB');
		expect(mockUploadImage).not.toHaveBeenCalled();
		expect(onchange).not.toHaveBeenCalled();
	});

	it('shows the ApiError message when uploadImage rejects with an ApiError', async () => {
		mockUploadImage.mockRejectedValue(new ApiError(400, 'Invalid image payload'));
		const onchange = vi.fn();
		const { container } = render(ImageUploader, {
			props: { value: '', onchange }
		});

		const input = container.querySelector<HTMLInputElement>('input[type="file"]');
		await selectFile(input!, makeFile('bad.png', 'image/png'));

		const error = await waitFor(() => {
			const el = container.querySelector('.admin-error');
			expect(el).not.toBeNull();
			return el!;
		});
		expect(error.textContent).toBe('Invalid image payload');
		expect(onchange).not.toHaveBeenCalled();
	});

	it('uses a unique path input id and associates each label for two rendered instances', () => {
		const first = render(ImageUploader, {
			props: { value: '', onchange: vi.fn() }
		});
		const second = render(ImageUploader, {
			props: { value: '', onchange: vi.fn() }
		});

		const firstInput = first.container.querySelector<HTMLInputElement>('input[type="text"].admin-input');
		const secondInput = second.container.querySelector<HTMLInputElement>('input[type="text"].admin-input');
		expect(firstInput).not.toBeNull();
		expect(secondInput).not.toBeNull();
		expect(firstInput!.id).toBeTruthy();
		expect(secondInput!.id).toBeTruthy();
		expect(firstInput!.id).not.toBe(secondInput!.id);

		expect(within(first.container).getByLabelText('Image')).toBe(firstInput);
		expect(within(second.container).getByLabelText('Image')).toBe(secondInput);
	});
});
