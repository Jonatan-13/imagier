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
		.slice()
		.sort((a, b) => {
			if (params.theme === 'numbers') {
				const aValue = a.type === 'numeral' ? a.value : Infinity;
				const bValue = b.type === 'numeral' ? b.value : Infinity;
				if (aValue !== bValue) return aValue - bValue;
			}
			return a.word.localeCompare(b.word, 'fr');
		})
		.map(toCard);
	return { theme: params.theme, cards };
};
