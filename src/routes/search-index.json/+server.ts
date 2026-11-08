import { buildSearchIndex } from '$lib/server/vocab';

// Se genera una sola vez al compilar y se publica como archivo estático.
export const prerender = true;

export function GET() {
	return new Response(buildSearchIndex(), {
		headers: { 'content-type': 'application/json' }
	});
}
