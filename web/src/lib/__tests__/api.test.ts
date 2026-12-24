import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	ApiError,
	adminCreateProject,
	adminDeleteProject,
	adminGetProjects,
	adminLogin,
	adminLogout,
	adminReorderProjects,
	adminUpdateProject,
	deleteUpload,
	getAdminSession,
	getHealth,
	getLanguages,
	getProject,
	getProjects,
	uploadImage
} from '../api';
import {
	clearDataCache,
	hasProjectsCache,
	peekLanguages,
	peekProject,
	peekProjects,
	rememberLanguages,
	rememberProject,
	rememberProjects
} from '../dataCache';
import type { Language, NewProject, Project, ReorderItem } from '../types';

const project: Project = {
	id: 7,
	slug: 'wokis',
	title: 'Wokis',
	featuredTitle: 'Featured Wokis',
	description: [
		{ type: 'text', text: 'A project' },
		{ type: 'link', label: 'Repo', href: 'https://example.com/repo' }
	],
	longDescription: [{ type: 'text', text: 'A longer project description' }],
	image: '/images/wokis.png',
	imageAlt: 'Wokis screenshot',
	gallery: [{ image: '/images/wokis-gallery.png', alt: 'Gallery screenshot' }],
	sections: [
		{ type: 'heading', text: 'Overview' },
		{
			type: 'paragraph',
			segments: [
				{ type: 'text', text: 'Section paragraph' },
				{ type: 'link', label: 'Section link', href: 'https://example.com/section' }
			]
		},
		{
			type: 'image',
			image: '/images/wokis-section.png',
			alt: 'Section screenshot',
			caption: 'Section caption'
		},
		{ type: 'quote', text: 'A quote', attribution: 'Someone' }
	],
	year: 2024,
	languages: [{ label: 'Kotlin', className: 'kotlin' }],
	tags: ['kotlin', 'ktor'],
	links: [{ label: 'Docs', href: 'https://example.com/docs' }],
	visible: true,
	featured: false,
	sortOrder: 1
};

const newProject: NewProject = {
	title: 'New Project',
	description: [],
	image: '/images/new.png',
	imageAlt: 'New project screenshot',
	languages: [{ label: 'Java', className: 'java' }],
	links: [],
	visible: true,
	featured: false,
	sortOrder: 2,
	slug: 'new-project',
	longDescription: [],
	gallery: [],
	sections: [{ type: 'paragraph', segments: [{ type: 'text', text: 'New section' }] }],
	year: 2025,
	tags: ['java']
};

function createResponse(
	body: unknown,
	options: {
		status?: number;
		statusText?: string;
		contentType?: string | null;
		text?: string;
	} = {}
): Response {
	const status = options.status ?? 200;
	const statusText = options.statusText ?? 'OK';
	const contentType = options.contentType === undefined ? 'application/json' : options.contentType;
	const headers = new Headers();
	if (contentType !== null) {
		headers.set('content-type', contentType);
	}
	const rawText = options.text !== undefined ? options.text : body === undefined ? '' : JSON.stringify(body);

	return {
		ok: status >= 200 && status < 300,
		status,
		statusText,
		headers,
		json: async () => {
			if (body === undefined) {
				throw new SyntaxError('Unexpected end of JSON input');
			}
			return body;
		},
		text: async () => rawText
	} as unknown as Response;
}

function getFetchMock() {
	const fetchMock = vi.fn();
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

function getCall(fetchMock: ReturnType<typeof vi.fn>, index = 0): [string, RequestInit] {
	return fetchMock.mock.calls[index] as [string, RequestInit];
}

function getHeaders(init: RequestInit): Headers {
	expect(init.headers).toBeInstanceOf(Headers);
	return init.headers as Headers;
}

describe('api', () => {
	beforeEach(() => {
		clearDataCache();
		vi.stubGlobal('fetch', vi.fn());
	});

	afterEach(() => {
		clearDataCache();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('uses relative /api paths for every API function and same-origin credentials', async () => {
		const fetchMock = getFetchMock();
		fetchMock.mockResolvedValue(createResponse([project]));

		const calls: Array<() => Promise<unknown>> = [
			() => getProjects(),
			() => getLanguages(),
			() => getHealth(),
			() => getAdminSession(),
			() => adminLogin('secret'),
			() => adminLogout(),
			() => adminGetProjects(),
			() => adminCreateProject(newProject),
			() => adminUpdateProject(project),
			() => adminDeleteProject(project.id),
			() => adminReorderProjects([{ id: 7, sortOrder: 1 }]),
			() => getProject(project.slug),
			() => deleteUpload('photo.png')
		];

		for (const call of calls) {
			await call();
		}

		expect(fetchMock).toHaveBeenCalledTimes(calls.length);

		for (const [url, init] of fetchMock.mock.calls as Array<[string, RequestInit]>) {
			expect(url.startsWith('/api')).toBe(true);
			expect(url).not.toMatch(/^https?:\/\//);
			expect(url).not.toContain('://');
			expect(init.credentials).toBe('same-origin');
		}

		const urls = fetchMock.mock.calls.map(([url]) => url as string);
		expect(urls).toContain('/api/admin/session');
	});

	describe('getProject', () => {
		it('sends GET /api/projects/{encoded slug} with same-origin credentials and decodes the JSON project', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(project));

			const result = await getProject('wokis');

			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/projects/wokis');
			expect(url.startsWith('/api')).toBe(true);
			expect(url).not.toContain('://');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
			expect(result).toEqual(project);
		});

		it('encodes special characters in the slug', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(project));

			await getProject('my project/with?chars&more');

			const [url] = getCall(fetchMock);
			expect(url).toBe('/api/projects/my%20project%2Fwith%3Fchars%26more');
		});

		it('throws ApiError with status and JSON error message on failure', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ error: 'Project not found' },
					{ status: 404, statusText: 'Not Found' }
				)
			);

			const promise = getProject('missing');

			await expect(promise).rejects.toBeInstanceOf(ApiError);
			await expect(promise).rejects.toMatchObject({
				name: 'ApiError',
				status: 404,
				message: 'Project not found'
			});
		});
	});

	describe('getProjects', () => {
		it('sends GET /api/projects with same-origin credentials and decodes the JSON list', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse([project]));

			const result = await getProjects();

			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/projects');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
			expect(result).toEqual([project]);
		});

		it('returns an empty array when the response body is an empty JSON list', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse([]));

			await expect(getProjects()).resolves.toEqual([]);
		});
	});

	describe('getLanguages', () => {
		it('sends GET /api/languages with same-origin credentials and no body or Content-Type', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse([]));

			await getLanguages();

			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/languages');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
		});

		it('decodes the JSON array of { label, className, color }', async () => {
			const fetchMock = getFetchMock();
			const languages: Language[] = [
				{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
				{ label: 'Java', className: 'java', color: null },
				{ label: 'Python', className: 'python' }
			];
			fetchMock.mockResolvedValue(createResponse(languages));

			const result = await getLanguages();

			expect(result).toEqual(languages);
		});

		it('throws ApiError on non-OK responses', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ error: 'Languages unavailable' }, { status: 500, statusText: 'Internal Server Error' })
			);

			const promise = getLanguages();

			await expect(promise).rejects.toBeInstanceOf(ApiError);
			await expect(promise).rejects.toMatchObject({
				name: 'ApiError',
				status: 500,
				message: 'Languages unavailable'
			});
		});
	});

	describe('getHealth', () => {
		it('sends GET /api/health and decodes the JSON status', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse({ status: 'ok' }));

			const result = await getHealth();

			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/health');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(result).toEqual({ status: 'ok' });
		});
	});

	describe('adminLogin', () => {
		it('sends POST /api/admin/login with a JSON password body and returns undefined on 204', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			const result = await adminLogin('super-secret');

			expect(result).toBeUndefined();
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/login');
			expect(init.method).toBe('POST');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBe(JSON.stringify({ password: 'super-secret' }));
			expect(getHeaders(init).get('content-type')).toBe('application/json');
		});

		it('decodes a JSON login response body when provided', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse({ ok: true }));

			const result = await adminLogin('pw');

			expect(result).toEqual({ ok: true });
		});
	});

	describe('adminLogout', () => {
		it('sends POST /api/admin/logout with no body or content-type and returns undefined', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			const result = await adminLogout();

			expect(result).toBeUndefined();
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/logout');
			expect(init.method).toBe('POST');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
		});
	});

	describe('adminGetProjects', () => {
		it('sends GET /api/admin/projects and decodes the JSON list', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse([project]));

			const result = await adminGetProjects();

			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(result).toEqual([project]);
		});
	});

	describe('getAdminSession', () => {
		it('sends GET /api/admin/session with same-origin credentials and decodes { authenticated: true }', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse({ authenticated: true }));

			const result = await getAdminSession();

			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/session');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
			expect(result).toEqual({ authenticated: true });
		});

		it('decodes { authenticated: false }', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse({ authenticated: false }));

			const result = await getAdminSession();

			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/session');
			expect(init.method).toBeUndefined();
			expect(init.credentials).toBe('same-origin');
			expect(result).toEqual({ authenticated: false });
		});

		it('throws ApiError on non-OK responses', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ error: 'Unauthorized' },
					{ status: 401, statusText: 'Unauthorized' }
				)
			);

			const promise = getAdminSession();

			await expect(promise).rejects.toBeInstanceOf(ApiError);
			await expect(promise).rejects.toMatchObject({
				name: 'ApiError',
				status: 401,
				message: 'Unauthorized'
			});
		});
	});

	describe('adminCreateProject', () => {
		it('sends POST /api/admin/projects with the JSON-encoded new project', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(project, { status: 201, statusText: 'Created' }));

			const result = await adminCreateProject(newProject);

			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects');
			expect(init.method).toBe('POST');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBe(JSON.stringify(newProject));
			expect(getHeaders(init).get('content-type')).toBe('application/json');
			expect(result).toEqual(project);
		});

		it('returns undefined when the server replies 204', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			await expect(adminCreateProject(newProject)).resolves.toBeUndefined();
		});
	});

	describe('adminUpdateProject', () => {
		it('sends PUT /api/admin/projects/{id} with the JSON-encoded project', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(project));

			const result = await adminUpdateProject(project);

			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects/7');
			expect(init.method).toBe('PUT');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBe(JSON.stringify(project));
			expect(getHeaders(init).get('content-type')).toBe('application/json');
			expect(result).toEqual(project);
		});

		it('uses the project id in the path for other ids and returns undefined on 204', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			const other = { ...project, id: 42, title: 'Other' };
			const result = await adminUpdateProject(other);

			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects/42');
			expect(init.method).toBe('PUT');
			expect(init.body).toBe(JSON.stringify(other));
			expect(result).toBeUndefined();
		});
	});

	describe('adminDeleteProject', () => {
		it('sends DELETE /api/admin/projects/{id} with no body and returns undefined on 204', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			const result = await adminDeleteProject(7);

			expect(result).toBeUndefined();
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects/7');
			expect(init.method).toBe('DELETE');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
		});

		it('builds the delete URL from the supplied id', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			await adminDeleteProject(123);

			const [url] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects/123');
		});
	});

	describe('adminReorderProjects', () => {
		const order: ReorderItem[] = [
			{ id: 7, sortOrder: 1 },
			{ id: 42, sortOrder: 2 }
		];

		it('sends POST /api/admin/projects/reorder with same-origin credentials, JSON content-type, and the JSON-encoded order body', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse({ status: 'ok' }));

			await adminReorderProjects(order);

			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/projects/reorder');
			expect(init.method).toBe('POST');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBe(JSON.stringify({ order }));
			expect(getHeaders(init).get('content-type')).toBe('application/json');
		});

		it('resolves with the decoded JSON ack on a 200 {"status":"ok"} response', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse({ status: 'ok' }));

			await expect(adminReorderProjects(order)).resolves.toEqual({ status: 'ok' });
		});

		it('throws ApiError with status and JSON error message on failure', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ error: 'Order is invalid' },
					{ status: 400, statusText: 'Bad Request' }
				)
			);

			const promise = adminReorderProjects(order);

			await expect(promise).rejects.toBeInstanceOf(ApiError);
			await expect(promise).rejects.toMatchObject({
				name: 'ApiError',
				status: 400,
				message: 'Order is invalid'
			});
		});
	});

	describe('uploadImage', () => {
		it('sends POST /api/admin/uploads with FormData field "file", same-origin credentials and no Content-Type header', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ path: '/uploads/photo.png' }, { status: 201, statusText: 'Created' })
			);
			const file = new File(['image-bytes'], 'photo.png', { type: 'image/png' });

			const result = await uploadImage(file);

			expect(result).toEqual({ path: '/uploads/photo.png' });
			expect(fetchMock).toHaveBeenCalledTimes(1);
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/uploads');
			expect(init.method).toBe('POST');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeInstanceOf(FormData);
			const formData = init.body as FormData;
			expect(formData.get('file')).toBe(file);
			expect(init.headers).toBeUndefined();
		});

		it('throws ApiError with status and JSON "error" message on non-OK response', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ error: 'File too large' },
					{ status: 413, statusText: 'Payload Too Large' }
				)
			);
			const file = new File(['image-bytes'], 'photo.png', { type: 'image/png' });

			const promise = uploadImage(file);

			await expect(promise).rejects.toBeInstanceOf(ApiError);
			await expect(promise).rejects.toMatchObject({
				name: 'ApiError',
				status: 413,
				message: 'File too large'
			});
		});
	});

	describe('deleteUpload', () => {
		it('sends DELETE /api/admin/uploads/{encoded name} with same-origin credentials and returns undefined on 204', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			const result = await deleteUpload('photo.png');

			expect(result).toBeUndefined();
			const [url, init] = getCall(fetchMock);
			expect(url).toBe('/api/admin/uploads/photo.png');
			expect(init.method).toBe('DELETE');
			expect(init.credentials).toBe('same-origin');
			expect(init.body).toBeUndefined();
			expect(getHeaders(init).has('content-type')).toBe(false);
		});

		it('encodes special characters in the upload name', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(undefined, { status: 204, statusText: 'No Content' }));

			await deleteUpload('my photo#1.png');

			const [url] = getCall(fetchMock);
			expect(url).toBe('/api/admin/uploads/my%20photo%231.png');
		});
	});

	describe('error handling', () => {
		it('throws ApiError with status and JSON "error" message when response is not ok', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ error: 'Invalid password' },
					{ status: 401, statusText: 'Unauthorized' }
				)
			);

			const promise = adminLogin('wrong');

			await expect(promise).rejects.toBeInstanceOf(ApiError);
			await expect(promise).rejects.toMatchObject({
				name: 'ApiError',
				status: 401,
				message: 'Invalid password'
			});
		});

		it('prefers the JSON "error" field over "message" and status text', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ error: 'Project not found', message: 'Fallback message' },
					{ status: 404, statusText: 'Not Found' }
				)
			);

			await expect(adminUpdateProject(project)).rejects.toMatchObject({
				status: 404,
				message: 'Project not found'
			});
		});

		it('uses the JSON "message" field when "error" is missing', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(
					{ message: 'Title is required' },
					{ status: 400, statusText: 'Bad Request' }
				)
			);

			await expect(adminCreateProject(newProject)).rejects.toMatchObject({
				status: 400,
				message: 'Title is required'
			});
		});

		it('falls back to statusText when the JSON error body has no error/message', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({}, { status: 403, statusText: 'Forbidden' })
			);

			await expect(adminGetProjects()).rejects.toMatchObject({
				status: 403,
				message: 'Forbidden'
			});
		});

		it('keeps statusText when JSON error body is malformed', async () => {
			const fetchMock = getFetchMock();
			const malformed = createResponse(undefined, {
				status: 500,
				statusText: 'Internal Server Error'
			});
			malformed.json = vi.fn().mockRejectedValue(new SyntaxError('Unexpected token'));
			fetchMock.mockResolvedValue(malformed);

			await expect(getProjects()).rejects.toMatchObject({
				status: 500,
				message: 'Internal Server Error'
			});
		});

		it('uses a plain-text error body when content-type is not JSON', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 502,
					statusText: 'Bad Gateway',
					contentType: 'text/plain',
					text: '  Upstream unavailable  \n'
				})
			);

			await expect(getHealth()).rejects.toMatchObject({
				status: 502,
				message: 'Upstream unavailable'
			});
		});

		it('falls back to a generated status message when statusText is empty', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 503,
					statusText: '',
					contentType: 'text/plain',
					text: '   '
				})
			);

			await expect(adminLogout()).rejects.toMatchObject({
				status: 503,
				message: 'Request failed with status 503'
			});
		});

		it('throws ApiError from adminDeleteProject on failure', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ error: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' })
			);

			await expect(adminDeleteProject(7)).rejects.toMatchObject({
				status: 401,
				message: 'Unauthorized'
			});
		});
	});

	describe('response body handling', () => {
		it('returns undefined for non-JSON successful responses without parsing the body', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 200,
					contentType: 'text/html',
					text: '<html>ok</html>'
				})
			);

			await expect(adminCreateProject(newProject)).resolves.toBeUndefined();
		});

		it('returns undefined for an empty JSON response body', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 200,
					contentType: 'application/json',
					text: ''
				})
			);

			await expect(adminUpdateProject(project)).resolves.toBeUndefined();
		});

		it('handles a successful JSON response without content-type header', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(project, { status: 200, contentType: null })
			);

			await expect(adminGetProjects()).resolves.toBeUndefined();
		});

		it('throws SyntaxError for a successful response claiming JSON with an invalid body', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 200,
					contentType: 'application/json',
					text: '{not json'
				})
			);

			await expect(getProjects()).rejects.toBeInstanceOf(SyntaxError);
		});

		it('does not override an explicit content-type header supplied to request', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(project));

			await adminUpdateProject(project);

			const [, init] = getCall(fetchMock);
			const headers = getHeaders(init);
			expect(headers.get('content-type')).toBe('application/json');
			expect(headers.get('content-type')?.split(',').length).toBe(1);
		});
	});

	describe('data cache writes on successful getters', () => {
		it('getProjects warms peekProjects and hasProjectsCache with the decoded list', async () => {
			const projects = [project, { ...project, id: 42, slug: 'other', title: 'Other' }];
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(projects));

			const result = await getProjects();

			expect(result).toEqual(projects);
			expect(hasProjectsCache()).toBe(true);
			expect(peekProjects()).toEqual(projects);
		});

		it('getProjects warms the cache with an empty list when the server returns []', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse([]));

			await expect(getProjects()).resolves.toEqual([]);

			expect(hasProjectsCache()).toBe(true);
			expect(peekProjects()).toEqual([]);
		});

		it('getProject warms peekProject for the requested slug', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(project));

			const result = await getProject('wokis');

			expect(result).toEqual(project);
			expect(peekProject('wokis')).toEqual(project);
			expect(peekProject('other')).toBeNull();
		});

		it('getLanguages warms peekLanguages with the decoded list', async () => {
			const languages: Language[] = [
				{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' },
				{ label: 'Java', className: 'java', color: null }
			];
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(createResponse(languages));

			const result = await getLanguages();

			expect(result).toEqual(languages);
			expect(peekLanguages()).toEqual(languages);
		});
	});

	describe('data cache stays untouched on failed getters', () => {
		it('a failed getProjects leaves a previously cached list intact', async () => {
			const cached = [{ ...project, id: 99, slug: 'cached', title: 'Cached' }];
			rememberProjects(cached);
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ error: 'Projects unavailable' }, { status: 500, statusText: 'Internal Server Error' })
			);

			await expect(getProjects()).rejects.toMatchObject({
				status: 500,
				message: 'Projects unavailable'
			});

			expect(hasProjectsCache()).toBe(true);
			expect(peekProjects()).toEqual(cached);
		});

		it('a failed getProjects does not warm an empty cache', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockRejectedValue(new Error('Network down'));

			await expect(getProjects()).rejects.toThrow('Network down');

			expect(hasProjectsCache()).toBe(false);
			expect(peekProjects()).toEqual([]);
		});

		it('a failed getProject does not warm the slug cache and leaves the project list intact', async () => {
			const cached = { ...project, id: 5, slug: 'cached', title: 'Cached' };
			rememberProjects([cached]);
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ error: 'Project not found' }, { status: 404, statusText: 'Not Found' })
			);

			await expect(getProject('missing')).rejects.toMatchObject({
				status: 404,
				message: 'Project not found'
			});

			expect(peekProject('missing')).toBeNull();
			expect(peekProjects()).toEqual([cached]);
		});

		it('a 200 empty JSON getProject response does not create a broken peekProject entry', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 200,
					contentType: 'application/json',
					text: ''
				})
			);

			await expect(getProject('empty-body')).resolves.toBeUndefined();

			expect(peekProject('empty-body')).toBeNull();
		});

		it('a 200 empty JSON getProject response preserves an already cached project', async () => {
			const existing = { ...project, id: 77, slug: 'empty-body', title: 'Existing' };
			rememberProject('empty-body', existing);
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 200,
					contentType: 'application/json',
					text: ''
				})
			);

			await expect(getProject('empty-body')).resolves.toBeUndefined();

			expect(peekProject('empty-body')).toEqual(existing);
		});

		it('a 200 non-JSON getProject response does not create a broken peekProject entry', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, {
					status: 200,
					contentType: 'text/html',
					text: '<html>ok</html>'
				})
			);

			await expect(getProject('non-json')).resolves.toBeUndefined();

			expect(peekProject('non-json')).toBeNull();
		});

		it('a 204 getProject response does not create a peekProject entry', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse(undefined, { status: 204, statusText: 'No Content' })
			);

			await expect(getProject('no-content')).resolves.toBeUndefined();

			expect(peekProject('no-content')).toBeNull();
		});

		it('a failed getLanguages leaves previously cached languages intact', async () => {
			const cached: Language[] = [{ label: 'Kotlin', className: 'kotlin', color: '#A97BFF' }];
			rememberLanguages(cached);
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ error: 'Languages unavailable' }, { status: 500, statusText: 'Internal Server Error' })
			);

			await expect(getLanguages()).rejects.toMatchObject({
				status: 500,
				message: 'Languages unavailable'
			});

			expect(peekLanguages()).toEqual(cached);
		});

		it('a failed getLanguages does not warm an empty cache', async () => {
			const fetchMock = getFetchMock();
			fetchMock.mockResolvedValue(
				createResponse({ error: 'Languages unavailable' }, { status: 500, statusText: 'Internal Server Error' })
			);

			await expect(getLanguages()).rejects.toBeInstanceOf(ApiError);

			expect(peekLanguages()).toEqual([]);
		});
	});
});
