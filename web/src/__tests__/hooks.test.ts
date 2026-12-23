import { afterEach, describe, expect, it, vi } from 'vitest';

type Reroute = (input: { url: URL }) => string | undefined;
type InitHook = () => void;

async function loadReroute(): Promise<Reroute> {
	const modules = import.meta.glob<Record<string, unknown>>('../hooks*.{js,ts}', { eager: true });
	const mod = Object.values(modules).find((m) => typeof m.reroute === 'function');
	expect(mod, 'expected a hooks module exporting reroute').toBeDefined();
	const reroute = mod!.reroute;
	expect(typeof reroute).toBe('function');
	return reroute as Reroute;
}

async function loadClientInit(): Promise<InitHook> {
	const modules = import.meta.glob<Record<string, unknown>>('../hooks.client.{js,ts}', { eager: true });
	const mod = modules['../hooks.client.js'] ?? modules['../hooks.client.ts'];
	expect(mod, 'expected src/hooks.client.js to exist').toBeDefined();
	const init = mod!.init;
	expect(typeof init).toBe('function');
	return init as InitHook;
}

function stubBrowserEnv(href: string): { replaceState: ReturnType<typeof vi.fn> } {
	const replaceState = vi.fn();
	vi.stubGlobal('window', { location: new URL(href) });
	vi.stubGlobal('history', { state: { marker: 1 }, replaceState });
	return { replaceState };
}

describe('reroute hook: /projects.html legacy redirect', () => {
	it('rewrites /projects.html to /projects', async () => {
		const reroute = await loadReroute();
		expect(reroute({ url: new URL('http://x/projects.html') })).toBe('/projects');
	});

	it('rewrites /projects.html/ (trailing slash) to /projects', async () => {
		const reroute = await loadReroute();
		expect(reroute({ url: new URL('http://x/projects.html/') })).toBe('/projects');
	});

	it('returns a plain pathname for a URL carrying query string and hash', async () => {
		const reroute = await loadReroute();
		// Kit itself applies the returned pathname to a copy of the URL
		// (tmp.pathname = rerouted), so it preserves search/hash; the hook must
		// return the pathname only, never '/projects?x=1#y' (that would corrupt
		// the pathname).
		const withQueryAndHash = new URL('http://x/projects.html?x=1#y');
		const withSubPath = new URL('http://x/projects.html/?x=1#y');

		expect(reroute({ url: withQueryAndHash })).toBe('/projects');
		expect(reroute({ url: withSubPath })).toBe('/projects');

		// Purity: the hook must not mutate the input URL's search/hash.
		expect(withQueryAndHash.search).toBe('?x=1');
		expect(withQueryAndHash.hash).toBe('#y');
		expect(withSubPath.search).toBe('?x=1');
		expect(withSubPath.hash).toBe('#y');
	});

	it('returns undefined for normal paths', async () => {
		const reroute = await loadReroute();
		expect(reroute({ url: new URL('http://x/') })).toBeUndefined();
		expect(reroute({ url: new URL('http://x/projects') })).toBeUndefined();
		expect(reroute({ url: new URL('http://x/admin') })).toBeUndefined();
	});

	it('does not rewrite lookalike paths', async () => {
		const reroute = await loadReroute();
		expect(reroute({ url: new URL('http://x/projects.html.bak') })).toBeUndefined();
		expect(reroute({ url: new URL('http://x/projects.html.bak/') })).toBeUndefined();
		expect(reroute({ url: new URL('http://x/projects.htmlx') })).toBeUndefined();
		expect(reroute({ url: new URL('http://x/projects/') })).toBeUndefined();
	});
});

describe('client init hook', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('rewrites /projects.html?x=1#y to /projects preserving query, hash and history state', async () => {
		const init = await loadClientInit();
		const { replaceState } = stubBrowserEnv('http://x/projects.html?x=1#y');

		init();

		expect(replaceState).toHaveBeenCalledTimes(1);
		expect(replaceState).toHaveBeenCalledWith({ marker: 1 }, '', '/projects?x=1#y');
	});

	it('rewrites /projects.html/?x=1#y (trailing slash) preserving query, hash and history state', async () => {
		const init = await loadClientInit();
		const { replaceState } = stubBrowserEnv('http://x/projects.html/?x=1#y');

		init();

		expect(replaceState).toHaveBeenCalledTimes(1);
		expect(replaceState).toHaveBeenCalledWith({ marker: 1 }, '', '/projects?x=1#y');
	});

	it('does nothing on normal paths', async () => {
		const init = await loadClientInit();
		for (const path of ['/', '/projects', '/admin']) {
			const { replaceState } = stubBrowserEnv(`http://x${path}`);
			init();
			expect(replaceState, `should not rewrite ${path}`).not.toHaveBeenCalled();
			vi.unstubAllGlobals();
		}
	});

	it('does nothing on lookalike paths', async () => {
		const init = await loadClientInit();
		const { replaceState } = stubBrowserEnv('http://x/projects.html.bak');
		init();
		expect(replaceState).not.toHaveBeenCalled();
	});
});
