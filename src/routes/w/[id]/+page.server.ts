import { error } from '@sveltejs/kit';
import { allEntries, getEntry, toCard } from '$lib/server/vocab';
import { aiPhotoNumbers } from '$lib/server/credits';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => allEntries.map((e) => ({ id: e.id }));

export const load: PageServerLoad = ({ params }) => {
	const entry = getEntry(params.id);
	if (!entry) error(404, 'Palabra no encontrada');
	return { entry, card: toCard(entry), aiPhotos: aiPhotoNumbers(entry.theme, entry.id, entry.images.length) };
};
