import type { Entry } from './vocab';

/** Pasa una palabra a id: sin tildes, minúsculas, guiones (élève → eleve, lunettes de soleil → lunettes-de-soleil). */
export function slug(word: string): string {
	return word
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/** Rutas esperadas (relativas a `static/`) para una entrada, derivadas por convención. */
export function expectedAssets(entry: Entry): string[] {
	const files: string[] = [];
	entry.images.forEach((_, i) => files.push(`img/${entry.id}-${i + 1}.webp`));
	files.push(`audio/${entry.id}.slow.mp3`);
	entry.examples.forEach((_, i) => files.push(`audio/${entry.id}.ex${i + 1}.slow.mp3`));
	if (entry.type === 'noun' && entry.feminine) {
		files.push(`audio/${slug(entry.feminine.word)}.slow.mp3`);
	}
	return files;
}
