import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// Sitio 100 % estático para GitHub Pages.
		adapter: adapter({ pages: 'build', assets: 'build', fallback: undefined, strict: true }),
		// En GitHub Pages el sitio vive en /imagier; el workflow define BASE_PATH.
		paths: { base: process.env.BASE_PATH ?? '' },
		prerender: {
			// Mientras no existan todas las fotos, no fallar la compilación por /img/*.webp.
			// Las que falten se detectan con `npm run validate:assets`; la página muestra un marcador.
			handleHttpError: ({ path, message }) => {
				if (/\/img\/[^/]+\.webp$/.test(path)) return;
				throw new Error(message);
			}
		}
	}
};

export default config;
