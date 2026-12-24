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
import GalleryEditor from '../GalleryEditor.svelte';

type GalleryEntry = { image: string; alt: string };

const mockUploadImage = vi.mocked(uploadImage);

function snapshot<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

function makeFile(name: string, type: string, size = 1024): File {
	const file = new File(['x'], name, { type });
	Object.defineProperty(file, 'size', { value: size });
	return file;
}

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((res) => {
		resolve = res;
	});
	return { promise, resolve };
}

function makeImages(): GalleryEntry[] {
	return [
		{ image: '/api/uploads/existing-1.png', alt: 'Existing one' },
		{ image: '/api/uploads/existing-2.png', alt: 'Existing two' }
	];
}

function getZone(container: HTMLElement): HTMLElement {
	const zone = container.querySelector<HTMLElement>('.admin-gallery-drop');
	if (!zone) throw new Error('gallery drop zone not found');
	return zone;
}

function getFileInput(container: HTMLElement): HTMLInputElement {
	const input = container.querySelector<HTMLInputElement>(
		'.admin-gallery-drop input[type="file"]'
	);
	if (!input) throw new Error('gallery file input not found');
	return input;
}

function getRows(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll<HTMLElement>('.admin-row'));
}

function dropFiles(zone: Element, files: File[]) {
	return fireEvent.drop(zone, {
		dataTransfer: { files }
	});
}

function selectFiles(input: HTMLInputElement, files: File[]) {
	Object.defineProperty(input, 'files', {
		configurable: true,
		value: files
	});
	return fireEvent.change(input);
}

beforeEach(() => {
	mockUploadImage.mockReset();
});

afterEach(() => {
	cleanup();
});

describe('GalleryEditor', () => {
	it('renders the multi-file drop zone with accept list and hint alongside existing rows', () => {
		const { container, getByRole, getByText } = render(GalleryEditor, {
			props: { images: makeImages(), onchange: vi.fn() }
		});

		const zone = getByRole('region', { name: 'Upload gallery images' });
		expect(zone.classList.contains('admin-gallery-drop')).toBe(true);

		const input = getFileInput(container);
		expect(input.multiple).toBe(true);
		expect(input.getAttribute('accept')).toBe(
			'image/png,image/jpeg,image/webp,image/gif,image/avif'
		);
		expect(getByText('Choose images or drag and drop them here (max 5MB each).')).not.toBeNull();
		expect(getRows(container)).toHaveLength(2);
	});

	it('dropping multiple valid files uploads them sequentially and appends entries in order without mutating input', async () => {
		mockUploadImage
			.mockResolvedValueOnce({ path: '/api/uploads/a.png' })
			.mockResolvedValueOnce({ path: '/api/uploads/b.png' });
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { container } = render(GalleryEditor, {
			props: { images, onchange }
		});

		const first = makeFile('a.png', 'image/png');
		const second = makeFile('b.png', 'image/png');
		await dropFiles(getZone(container), [first, second]);

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledTimes(1);
		});

		expect(mockUploadImage).toHaveBeenCalledTimes(2);
		expect(mockUploadImage.mock.calls[0][0]).toBe(first);
		expect(mockUploadImage.mock.calls[1][0]).toBe(second);

		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toHaveLength(4);
		expect(passed).toEqual([
			before[0],
			before[1],
			{ image: '/api/uploads/a.png', alt: '' },
			{ image: '/api/uploads/b.png', alt: '' }
		]);
		expect(passed).not.toBe(images);
		expect(passed[0]).not.toBe(images[0]);
		expect(passed[1]).not.toBe(images[1]);
		expect(images).toEqual(before);
	});

	it('selecting multiple files via the file input uploads them and appends entries in order', async () => {
		mockUploadImage
			.mockResolvedValueOnce({ path: '/api/uploads/one.png' })
			.mockResolvedValueOnce({ path: '/api/uploads/two.png' });
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { container } = render(GalleryEditor, {
			props: { images, onchange }
		});

		const input = getFileInput(container);
		expect(input.multiple).toBe(true);
		const one = makeFile('one.png', 'image/png');
		const two = makeFile('two.png', 'image/jpeg');
		await selectFiles(input, [one, two]);

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledTimes(1);
		});

		expect(mockUploadImage).toHaveBeenCalledTimes(2);
		expect(mockUploadImage.mock.calls[0][0]).toBe(one);
		expect(mockUploadImage.mock.calls[1][0]).toBe(two);

		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toEqual([
			before[0],
			before[1],
			{ image: '/api/uploads/one.png', alt: '' },
			{ image: '/api/uploads/two.png', alt: '' }
		]);
		expect(passed).not.toBe(images);
		expect(images).toEqual(before);
		expect(input.value).toBe('');
	});

	it('shows "Uploading 2 images…" while uploads are pending and disables the input', async () => {
		const first = deferred<{ path: string }>();
		const second = deferred<{ path: string }>();
		mockUploadImage.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
		const onchange = vi.fn();
		const { container, getByText } = render(GalleryEditor, {
			props: { images: makeImages(), onchange }
		});

		const input = getFileInput(container);
		await selectFiles(input, [makeFile('p1.png', 'image/png'), makeFile('p2.png', 'image/png')]);

		await waitFor(() => {
			expect(getByText('Uploading 2 images…')).not.toBeNull();
		});
		expect(input.disabled).toBe(true);

		first.resolve({ path: '/api/uploads/p1.png' });
		await waitFor(() => {
			expect(mockUploadImage).toHaveBeenCalledTimes(2);
		});
		expect(onchange).not.toHaveBeenCalled();

		second.resolve({ path: '/api/uploads/p2.png' });
		await waitFor(() => {
			expect(onchange).toHaveBeenCalledTimes(1);
		});
		await waitFor(() => {
			expect(input.disabled).toBe(false);
		});
		expect(container.textContent).not.toContain('Uploading');
	});

	it('reports unsupported type and oversize errors while still uploading and keeping the valid file', async () => {
		mockUploadImage.mockResolvedValue({ path: '/api/uploads/good.png' });
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { container } = render(GalleryEditor, {
			props: { images, onchange }
		});

		const badType = makeFile('notes.txt', 'text/plain');
		const tooBig = makeFile('huge.png', 'image/png', 5 * 1024 * 1024 + 1);
		const good = makeFile('good.png', 'image/png');
		await dropFiles(getZone(container), [badType, tooBig, good]);

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledTimes(1);
		});

		expect(mockUploadImage).toHaveBeenCalledTimes(1);
		expect(mockUploadImage.mock.calls[0][0]).toBe(good);

		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toEqual([
			before[0],
			before[1],
			{ image: '/api/uploads/good.png', alt: '' }
		]);
		expect(passed).not.toBe(images);
		expect(images).toEqual(before);

		const error = container.querySelector('[role="alert"].admin-error');
		expect(error).not.toBeNull();
		expect(error?.textContent).toContain(
			'Unsupported image type. Please use PNG, JPEG, WebP, GIF or AVIF.'
		);
		expect(error?.textContent).toContain('Image is too large. The maximum size is 5MB.');
	});

	it('shows an error and does not upload or call onchange when every selected file is invalid', async () => {
		const onchange = vi.fn();
		const { container } = render(GalleryEditor, {
			props: { images: makeImages(), onchange }
		});

		await selectFiles(getFileInput(container), [
			makeFile('notes.txt', 'text/plain'),
			makeFile('huge.png', 'image/png', 5 * 1024 * 1024 + 1)
		]);

		const error = await waitFor(() => {
			const el = container.querySelector('[role="alert"].admin-error');
			expect(el).not.toBeNull();
			return el!;
		});
		expect(error.textContent).toContain('Unsupported image type');
		expect(error.textContent).toContain('5MB');
		expect(mockUploadImage).not.toHaveBeenCalled();
		expect(onchange).not.toHaveBeenCalled();
	});

	it('reports "Upload failed. Please try again." for an ApiError rejection while keeping other successes', async () => {
		mockUploadImage
			.mockResolvedValueOnce({ path: '/api/uploads/ok.png' })
			.mockRejectedValueOnce(new ApiError(400, 'Invalid image payload'));
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { container } = render(GalleryEditor, {
			props: { images, onchange }
		});

		const ok = makeFile('ok.png', 'image/png');
		const failing = makeFile('fail.png', 'image/png');
		await dropFiles(getZone(container), [ok, failing]);

		await waitFor(() => {
			expect(onchange).toHaveBeenCalledTimes(1);
		});

		expect(mockUploadImage).toHaveBeenCalledTimes(2);
		expect(mockUploadImage.mock.calls[0][0]).toBe(ok);
		expect(mockUploadImage.mock.calls[1][0]).toBe(failing);

		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toEqual([
			before[0],
			before[1],
			{ image: '/api/uploads/ok.png', alt: '' }
		]);
		expect(images).toEqual(before);

		const error = await waitFor(() => {
			const el = container.querySelector('[role="alert"].admin-error');
			expect(el).not.toBeNull();
			return el!;
		});
		expect(error.textContent).toContain('Upload failed. Please try again.');
	});

	it('shows the upload failure error and does not call onchange when the only upload is rejected', async () => {
		mockUploadImage.mockRejectedValue(new ApiError(500, 'Server exploded'));
		const onchange = vi.fn();
		const { container } = render(GalleryEditor, {
			props: { images: makeImages(), onchange }
		});

		await selectFiles(getFileInput(container), [makeFile('fail.png', 'image/png')]);

		const error = await waitFor(() => {
			const el = container.querySelector('[role="alert"].admin-error');
			expect(el).not.toBeNull();
			return el!;
		});
		expect(error.textContent).toContain('Upload failed. Please try again.');
		expect(onchange).not.toHaveBeenCalled();
	});

	it('Add image still appends a blank row without mutating the input array', async () => {
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { getByText } = render(GalleryEditor, {
			props: { images, onchange }
		});

		await fireEvent.click(getByText('Add image'));

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toHaveLength(3);
		expect(passed.slice(0, 2)).toEqual(before);
		expect(passed[2]).toEqual({ image: '', alt: '' });
		expect(passed).not.toBe(images);
		expect(passed[0]).not.toBe(images[0]);
		expect(passed[1]).not.toBe(images[1]);
		expect(images).toEqual(before);
	});

	it('editing Alt on an existing row calls onchange with a cloned patched array', async () => {
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { container } = render(GalleryEditor, {
			props: { images, onchange }
		});

		const row = getRows(container)[1];
		const altInput = within(row).getByDisplayValue('Existing two');
		await fireEvent.input(altInput, { target: { value: 'Updated alt' } });

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toEqual([
			before[0],
			{ image: before[1].image, alt: 'Updated alt' }
		]);
		expect(passed).not.toBe(images);
		expect(passed[0]).not.toBe(images[0]);
		expect(passed[1]).not.toBe(images[1]);
		expect(images).toEqual(before);
	});

	it('Remove on an existing row drops the right index and clones the remaining rows', async () => {
		const onchange = vi.fn();
		const images = makeImages();
		const before = snapshot(images);
		const { container } = render(GalleryEditor, {
			props: { images, onchange }
		});

		const firstRow = getRows(container)[0];
		const remove = within(firstRow).getByText('Remove');
		await fireEvent.click(remove);

		expect(onchange).toHaveBeenCalledTimes(1);
		const passed = onchange.mock.calls[0][0] as GalleryEntry[];
		expect(passed).toEqual([before[1]]);
		expect(passed).not.toBe(images);
		expect(passed[0]).not.toBe(images[1]);
		expect(images).toEqual(before);
	});
});
