import { buildSearchIndex } from '$lib/server/vocab';

// Generated once at build time and published as a static file.
export const prerender = true;

export function GET() {
	return new Response(buildSearchIndex(), {
		headers: { 'content-type': 'application/json' }
	});
}
