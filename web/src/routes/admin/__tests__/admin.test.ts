import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPage from '../+page.svelte';
import type { Project } from '#lib/types';

const api = vi.hoisted(() => {
	class ApiError extends Error {
		status: number;

		constructor(status: number, message: string) {
			super(message);
			this.name = 'ApiError';
			this.status = status;
		}
	}

	return {
		ApiError,
		getAdminSession: vi.fn(),
		adminLogin: vi.fn(),
		adminLogout: vi.fn(),
		adminGetProjects: vi.fn(),
		adminCreateProject: vi.fn(),
		adminUpdateProject: vi.fn(),
		adminDeleteProject: vi.fn(),
		adminReorderProjects: vi.fn(),
		getProject: vi.fn(),
		uploadImage: vi.fn(),
		deleteUpload: vi.fn()
	};
});

vi.mock('#lib/api', () => api);

function makeProject(overrides: Partial<Project> = {}): Project {
	return {
		id: 1,
		slug: 'wokis-network',
		title: 'Wokis Network',
		featuredTitle: null,
		description: [{ type: 'text', text: 'A personal network.' }],
		longDescription: [{ type: 'text', text: 'Longer description of the project.' }],
		image: '/images/wokis.png',
		imageAlt: 'Wokis Network logo',
		gallery: [{ image: '/images/wokis-gallery.png', alt: 'Wokis gallery screenshot' }],
		sections: [
			{ type: 'heading', text: 'Overview' },
			{ type: 'paragraph', segments: [{ type: 'text', text: 'Project overview.' }] }
		],
		year: 2024,
		languages: [{ label: 'Kotlin', className: 'kotlin' }],
		tags: ['network', 'kotlin'],
		links: [{ label: 'Website', href: 'https://wokis.es' }],
		visible: true,
		featured: false,
		sortOrder: 0,
		...overrides
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	api.getAdminSession.mockResolvedValue({ authenticated: false });
	api.adminLogin.mockResolvedValue(undefined);
	api.adminLogout.mockResolvedValue(undefined);
	api.adminGetProjects.mockResolvedValue([]);
	api.adminCreateProject.mockResolvedValue(undefined);
	api.adminUpdateProject.mockResolvedValue(undefined);
	api.adminDeleteProject.mockResolvedValue(undefined);
	api.adminReorderProjects.mockResolvedValue(undefined);
	api.getProject.mockResolvedValue(makeProject());
	api.uploadImage.mockResolvedValue({ path: '/uploads/image.png' });
	api.deleteUpload.mockResolvedValue(undefined);
});

afterEach(() => {
	cleanup();
});

describe('admin page', () => {
	it('anonymous load shows login form and makes no adminGetProjects request', async () => {
		render(AdminPage);

		const heading = await screen.findByRole('heading', { name: 'Sign in' });
		expect(heading).toBeTruthy();

		expect(api.getAdminSession).toHaveBeenCalledTimes(1);
		expect(api.adminGetProjects).not.toHaveBeenCalled();

		const passwordInput = document.querySelector<HTMLInputElement>('#admin-password');
		expect(passwordInput).not.toBeNull();
		expect(passwordInput?.getAttribute('id')).toBe('admin-password');
		expect(passwordInput?.getAttribute('name')).toBe('password');
	});

	it('authenticated load fetches projects and renders the project list', async () => {
		api.getAdminSession.mockResolvedValue({ authenticated: true });
		api.adminGetProjects.mockResolvedValue([
			makeProject({ id: 1, title: 'Wokis Network', sortOrder: 0 }),
			makeProject({ id: 2, title: 'Second Admin Project', sortOrder: 1 })
		]);

		const { container } = render(AdminPage);

		await screen.findByRole('heading', { name: 'Projects' });
		await screen.findByText('Wokis Network');
		await screen.findByText('Second Admin Project');

		expect(api.getAdminSession).toHaveBeenCalledTimes(1);
		expect(api.adminGetProjects).toHaveBeenCalledTimes(1);

		const cards = container.querySelectorAll('.admin-project');
		expect(cards.length).toBe(2);

		const newProjectButton = await screen.findByRole('button', { name: 'New project' });
		expect(newProjectButton).toBeTruthy();
	});
});
