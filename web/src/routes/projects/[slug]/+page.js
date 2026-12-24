import { getProject, getProjects } from '#lib/api.ts';

/** @param {{ fetch?: typeof globalThis.fetch, params: { slug?: string } }} event */
export async function load({ fetch, params }) {
	const slug = params.slug ?? '';
	await Promise.allSettled([
		...(slug ? [getProject(slug, fetch)] : []),
		getProjects(fetch)
	]);
}
