/**
 * Legacy `.html` alias for the projects page.
 *
 * Runs before route matching on both the server and the client, so it does not
 * depend on the 404 fallback path's layout loader. Kit 3.7 types reroute as
 * returning a pathname (string) only; on the client the returned pathname is
 * applied to a copy of the incoming URL, which preserves search and hash.
 *
 * @param {{ url: URL }} event
 * @returns {string | undefined}
 */
export function reroute({ url }) {
	if (url.pathname === '/projects.html' || url.pathname === '/projects.html/') {
		return '/projects';
	}
}
