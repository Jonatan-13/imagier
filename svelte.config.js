import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// 100% static site for GitHub Pages.
		adapter: adapter({ pages: 'build', assets: 'build', fallback: undefined, strict: true }),
		// On GitHub Pages the site lives at /imagier; the workflow sets BASE_PATH.
		paths: { base: process.env.BASE_PATH ?? '' },
		prerender: {
			// While not all photos exist, do not fail the build because of /img/*.webp.
			// Missing ones are detected with `npm run validate:assets`; the page shows a placeholder.
			handleHttpError: ({ path, message }) => {
				if (/\/img\/[^/]+\.webp$/.test(path)) return;
				throw new Error(message);
			}
		}
	}
};

export default config;
