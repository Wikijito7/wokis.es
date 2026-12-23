import type { NewProject, Project } from '#lib/types';

const API_BASE = '/api';

export class ApiError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
	const headers = new Headers(init.headers);
	if (init.body !== undefined && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json');
	}

	const response = await fetch(`${API_BASE}${path}`, {
		...init,
		headers,
		credentials: 'same-origin'
	});

	if (!response.ok) {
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
		throw new ApiError(response.status, message);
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

export function getProjects(): Promise<Project[]> {
	return request<Project[]>('/projects');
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
