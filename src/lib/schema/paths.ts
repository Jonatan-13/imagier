import type { Entry } from './vocab';

/** Turns a word into an id: no accents, lowercase, hyphens (élève → eleve, lunettes de soleil → lunettes-de-soleil). */
export function slug(word: string): string {
	return word
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Expected paths (relative to `static/`) for an entry, derived by convention. */
export function expectedAssets(entry: Entry): string[] {
	const files: string[] = [];
	entry.images.forEach((_, i) => files.push(`img/${entry.theme}/${entry.id}-${i + 1}.webp`));
	files.push(`audio/${entry.theme}/${entry.id}.slow.mp3`);
	entry.examples.forEach((_, i) => files.push(`audio/${entry.theme}/${entry.id}.ex${i + 1}.slow.mp3`));
	if (entry.type === 'noun' && entry.feminine) {
		files.push(`audio/${entry.theme}/${slug(entry.feminine.word)}.slow.mp3`);
	}
	return files;
}
