import { error } from '@sveltejs/kit';
import { THEMES, entriesOfTheme, toCard } from '$lib/server/vocab';
import type { EntryGenerator, PageServerLoad } from './$types';

// Tells SvelteKit which pages to generate at build time.
export const entries: EntryGenerator = () => THEMES.map((theme) => ({ theme }));

export const load: PageServerLoad = ({ params }) => {
	if (!(THEMES as readonly string[]).includes(params.theme)) {
		error(404, 'Tema no encontrado');
	}
	const cards = entriesOfTheme(params.theme)
		.map(toCard)
		.sort((a, b) => a.word.localeCompare(b.word, 'fr'));
	return { theme: params.theme, cards };
};
