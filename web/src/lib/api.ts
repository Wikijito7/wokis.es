import type { Language, NewProject, Project, ReorderItem } from '#lib/types';
import { rememberLanguages, rememberProject, rememberProjects } from '#lib/dataCache';

const API_BASE = '/api';

export class ApiError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

async function readErrorMessage(response: Response): Promise<string> {
	let message = response.statusText || `Request failed with status ${response.status}`;
	const contentType = response.headers.get('content-type') ?? '';
	if (contentType.includes('application/json')) {
		try {
			const data: unknown = await response.json();
			if (data && typeof data === 'object') {
				const error = (data as { error?: unknown; message?: unknown }).error;
				const fallback = (data as { message?: unknown }).message;
				if (typeof error === 'string' && error) message = error;
				else if (typeof fallback === 'string' && fallback) message = fallback;
			}
		} catch {
			// Keep the HTTP status text when the body is not valid JSON.
		}
	} else {
		try {
			const text = await response.text();
			if (text.trim()) message = text.trim();
		} catch {
			// Keep the HTTP status text when the body cannot be read.
		}
	}
	return message;
}

async function request<T>(
	path: string,
	init: RequestInit = {},
	fetcher: typeof fetch = fetch
): Promise<T> {
	const headers = new Headers(init.headers);
	if (init.body !== undefined && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json');
	}

	const response = await fetcher(`${API_BASE}${path}`, {
		...init,
		headers,
		credentials: 'same-origin'
	});

	if (!response.ok) {
		throw new ApiError(response.status, await readErrorMessage(response));
	}

	if (response.status === 204) {
		return undefined as T;
	}

	const contentType = response.headers.get('content-type') ?? '';
	if (!contentType.includes('application/json')) {
		return undefined as T;
	}

	const text = await response.text();
	if (!text) {
		return undefined as T;
	}

	return JSON.parse(text) as T;
}

export async function getProjects(fetcher?: typeof fetch): Promise<Project[]> {
	const result = await request<Project[]>('/projects', {}, fetcher);
	rememberProjects(result ?? []);
	return result;
}

export async function getProject(slug: string, fetcher?: typeof fetch): Promise<Project> {
	const result = await request<Project>(`/projects/${encodeURIComponent(slug)}`, {}, fetcher);
	if (result) {
		rememberProject(slug, result);
	}
	return result;
}

export async function getLanguages(fetcher?: typeof fetch): Promise<Language[]> {
	const result = await request<Language[]>('/languages', {}, fetcher);
	rememberLanguages(result ?? []);
	return result;
}

export function getHealth(): Promise<{ status: string }> {
	return request<{ status: string }>('/health');
}

export function getAdminSession(): Promise<{ authenticated: boolean }> {
	return request<{ authenticated: boolean }>('/admin/session');
}

export function adminLogin(password: string): Promise<void> {
	return request<void>('/admin/login', {
		method: 'POST',
		body: JSON.stringify({ password })
	});
}

export function adminLogout(): Promise<void> {
	return request<void>('/admin/logout', { method: 'POST' });
}

export function adminGetProjects(): Promise<Project[]> {
	return request<Project[]>('/admin/projects');
}

export function adminCreateProject(project: NewProject): Promise<Project | void> {
	return request<Project | void>('/admin/projects', {
		method: 'POST',
		body: JSON.stringify(project)
	});
}

export function adminUpdateProject(project: Project): Promise<Project | void> {
	return request<Project | void>(`/admin/projects/${project.id}`, {
		method: 'PUT',
		body: JSON.stringify(project)
	});
}

export function adminDeleteProject(id: number): Promise<void> {
	return request<void>(`/admin/projects/${id}`, { method: 'DELETE' });
}

export function adminReorderProjects(order: ReorderItem[]): Promise<void> {
	return request<void>('/admin/projects/reorder', {
		method: 'POST',
		body: JSON.stringify({ order })
	});
}

export async function uploadImage(file: File): Promise<{ path: string }> {
	const formData = new FormData();
	formData.append('file', file);

	const response = await fetch(`${API_BASE}/admin/uploads`, {
		method: 'POST',
		body: formData,
		credentials: 'same-origin'
	});

	if (!response.ok) {
		throw new ApiError(response.status, await readErrorMessage(response));
	}

	const text = await response.text();
	let data: unknown;
	try {
		data = text ? JSON.parse(text) : undefined;
	} catch {
		throw new ApiError(response.status, `Upload response was not valid JSON (status ${response.status})`);
	}
	if (data && typeof data === 'object' && typeof (data as { path?: unknown }).path === 'string') {
		return { path: (data as { path: string }).path };
	}
	throw new ApiError(response.status, `Unexpected upload response with status ${response.status}`);
}

export function deleteUpload(name: string): Promise<void> {
	return request<void>(`/admin/uploads/${encodeURIComponent(name)}`, { method: 'DELETE' });
}
