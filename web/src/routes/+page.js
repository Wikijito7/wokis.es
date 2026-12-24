import { getProjects } from '#lib/api.ts';

/** @param {{ fetch?: typeof globalThis.fetch }} event */
export async function load({ fetch }) {
	await Promise.allSettled([getProjects(fetch)]);
}
