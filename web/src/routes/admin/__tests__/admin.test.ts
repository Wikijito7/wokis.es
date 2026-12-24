import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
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

	async function renderAuthenticated(): Promise<HTMLElement> {
		api.getAdminSession.mockResolvedValue({ authenticated: true });
		api.adminGetProjects.mockResolvedValue([
			makeProject({ id: 1, title: 'Wokis Network', sortOrder: 0 })
		]);

		const { container } = render(AdminPage);
		await screen.findByRole('heading', { name: 'Projects' });
		await screen.findByText('Wokis Network');
		return container;
	}

	it('renders Log out with the danger styling and keeps New project as the last toolbar button', async () => {
		const container = await renderAuthenticated();

		const logoutButton = screen.getByRole('button', { name: 'Log out' });
		expect(logoutButton.classList.contains('admin-btn--danger')).toBe(true);
		expect(logoutButton.classList.contains('admin-btn--secondary')).toBe(false);

		expect(screen.getByRole('button', { name: 'New project' })).toBeTruthy();
		const toolbarButtons = Array.from(
			container.querySelectorAll<HTMLButtonElement>('.admin-toolbar button')
		);
		expect(toolbarButtons.length).toBeGreaterThan(0);
		expect(toolbarButtons[toolbarButtons.length - 1].textContent?.trim()).toBe('New project');

		expect(api.adminLogout).not.toHaveBeenCalled();
	});

	it('requires a confirmation step before logging out and lets Cancel dismiss it', async () => {
		await renderAuthenticated();

		await fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

		expect(screen.getByRole('button', { name: 'Confirm log out' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
		expect(api.adminLogout).not.toHaveBeenCalled();

		await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

		expect(screen.queryByRole('button', { name: 'Confirm log out' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
		expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
		expect(api.adminLogout).not.toHaveBeenCalled();
	});

	it('logs out and clears the authenticated view after Confirm log out', async () => {
		api.getAdminSession.mockResolvedValue({ authenticated: true });
		api.adminGetProjects.mockResolvedValue([
			makeProject({ id: 1, title: 'Wokis Network', sortOrder: 0 })
		]);

		render(AdminPage);
		await screen.findByRole('heading', { name: 'Projects' });
		await screen.findByText('Wokis Network');

		await fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Confirm log out' }));

		await waitFor(() => {
			expect(api.adminLogout).toHaveBeenCalledTimes(1);
		});

		expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Confirm log out' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
		expect(screen.queryByText('Wokis Network')).toBeNull();
		expect(api.getAdminSession).toHaveBeenCalledTimes(1);
	});

	it('hides a project after a successful toggle and reloads the list without a page reload', async () => {
		api.getAdminSession.mockResolvedValue({ authenticated: true });
		const visibleProject = makeProject({
			id: 1,
			title: 'Wokis Network',
			visible: true,
			sortOrder: 0
		});
		const hiddenProject = makeProject({
			id: 1,
			title: 'Wokis Network',
			visible: false,
			sortOrder: 0
		});
		api.adminGetProjects
			.mockResolvedValueOnce([visibleProject])
			.mockResolvedValueOnce([hiddenProject]);

		const { container } = render(AdminPage);
		await screen.findByRole('heading', { name: 'Projects' });
		await screen.findByText('Wokis Network');

		const card = container.querySelector<HTMLElement>('.admin-project');
		expect(card).not.toBeNull();
		expect(card?.querySelector('[aria-label="Visible"]')?.classList.contains('status-eye')).toBe(
			true
		);

		await fireEvent.click(screen.getByRole('button', { name: 'Project actions' }));
		await fireEvent.click(screen.getByRole('menuitem', { name: 'Hide' }));

		await waitFor(() => {
			expect(api.adminUpdateProject).toHaveBeenCalledTimes(1);
		});
		expect(api.adminUpdateProject).toHaveBeenCalledWith({ ...visibleProject, visible: false });
		expect(api.adminGetProjects).toHaveBeenCalledTimes(2);

		await waitFor(() => {
			expect(screen.queryByLabelText('Visible')).toBeNull();
		});
		const hiddenEye = screen.getByLabelText('Hidden');
		expect(hiddenEye.classList.contains('status-eye-slash')).toBe(true);
		expect(hiddenEye.classList.contains('status-eye')).toBe(false);
		expect(screen.queryByLabelText('Not featured')).not.toBeNull();
		expect(screen.getByRole('heading', { name: 'Projects' })).toBeTruthy();
		expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull();
	});

	it('does not restore a stale logout confirmation after a 401 forces re-authentication', async () => {
		await renderAuthenticated();

		// Open the logout confirmation before the session expires.
		await fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
		expect(screen.getByRole('button', { name: 'Confirm log out' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();

		// Trigger the handleAuthError path through a project toggle returning 401.
		api.adminUpdateProject.mockRejectedValueOnce(
			new api.ApiError(401, 'Unauthorized')
		);
		await fireEvent.click(screen.getByRole('button', { name: 'Project actions' }));
		await fireEvent.click(screen.getByRole('menuitem', { name: 'Hide' }));

		await screen.findByRole('heading', { name: 'Sign in' });
		expect(screen.queryByRole('button', { name: 'Confirm log out' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();

		// Sign back in: the authentication screen must not revive the old confirmation.
		const password = document.querySelector<HTMLInputElement>('#admin-password')!;
		await fireEvent.input(password, { target: { value: 'secret' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

		await screen.findByRole('heading', { name: 'Projects' });
		await screen.findByText('Wokis Network');

		expect(screen.queryByRole('button', { name: 'Confirm log out' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
		expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
	});

	it('does not restore a stale logout confirmation after a reload 401 forces re-authentication', async () => {
		await renderAuthenticated();

		await fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
		expect(screen.getByRole('button', { name: 'Confirm log out' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();

		// A successful toggle calls reload(); the follow-up project list request returns 401.
		api.adminGetProjects.mockRejectedValueOnce(new api.ApiError(401, 'Unauthorized'));
		await fireEvent.click(screen.getByRole('button', { name: 'Project actions' }));
		await fireEvent.click(screen.getByRole('menuitem', { name: 'Hide' }));

		await screen.findByRole('heading', { name: 'Sign in' });
		expect(api.adminUpdateProject).toHaveBeenCalledTimes(1);
		expect(api.adminGetProjects).toHaveBeenCalledTimes(2);
		expect(screen.queryByRole('button', { name: 'Confirm log out' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();

		// Sign back in: the authentication screen must not revive the old confirmation.
		const password = document.querySelector<HTMLInputElement>('#admin-password')!;
		await fireEvent.input(password, { target: { value: 'secret' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

		await screen.findByRole('heading', { name: 'Projects' });
		await screen.findByText('Wokis Network');

		expect(screen.queryByRole('button', { name: 'Confirm log out' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
		expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
	});
});
