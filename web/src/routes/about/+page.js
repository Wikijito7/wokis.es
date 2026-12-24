import { getLanguages, getProjects } from '#lib/api.ts';

/** @param {{ fetch?: typeof globalThis.fetch }} event */
export async function load({ fetch }) {
	await Promise.allSettled([getLanguages(fetch), getProjects(fetch)]);
}
