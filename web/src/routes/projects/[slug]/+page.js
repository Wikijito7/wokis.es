import { error } from '@sveltejs/kit';
import { ApiError, getProject, getProjects } from '#lib/api.ts';

/** @param {{ fetch?: typeof globalThis.fetch, params: { slug?: string } }} event */
export async function load({ fetch, params }) {
	const slug = params.slug ?? '';
	const results = await Promise.allSettled([
		...(slug ? [getProject(slug, fetch)] : []),
		getProjects(fetch)
	]);
	if (slug) {
		const projectResult = results[0];
		if (
			projectResult &&
			projectResult.status === 'rejected' &&
			projectResult.reason instanceof ApiError &&
			projectResult.reason.status === 404
		) {
			// Broken slugs 404 here and render the root error page; the component
			// notFound state is only a post-mount fallback for client-side races.
			error(404, 'Not Found');
		}
	}
}
