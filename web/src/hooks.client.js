/**
 * Client-only navigation hook: cleans the legacy `.html` alias out of the
 * address bar.
 *
 * History entries are rewritten in place with `history.replaceState`, so the
 * browser URL matches the canonical `/projects` route without adding a history
 * entry. `history.state` is passed through unchanged because SvelteKit keeps
 * its internal history metadata there; `search` and `hash` are preserved.
 */
export function init() {
	const { pathname, search, hash } = window.location;
	if (pathname === '/projects.html' || pathname === '/projects.html/') {
		history.replaceState(history.state, '', '/projects' + search + hash);
	}
}
