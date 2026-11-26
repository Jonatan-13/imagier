import MiniSearch from 'minisearch';
import { vocabFileSchema, THEMES, type Entry } from '$lib/schema/vocab';
import { searchOptions, type SearchDoc } from '$lib/search';
import type { Card, Gender } from '$lib/types';
import { isAiPhoto } from './credits';

/**
 * Loads and validates all the vocabulary. Runs only on the server (at build time):
 * if any JSON violates the schema, the build fails.
 */
const files = import.meta.glob('/content/vocab/*.json', { eager: true, import: 'default' });

function load(): Entry[] {
	const entries: Entry[] = [];
	const seen = new Map<string, string>();
	const problems: string[] = [];

	for (const [path, raw] of Object.entries(files)) {
		const parsed = vocabFileSchema.safeParse(raw);
		if (!parsed.success) {
			for (const issue of parsed.error.issues) {
				problems.push(`${path}: ${issue.path.join('.')}: ${issue.message}`);
			}
			continue;
		}
		for (const entry of parsed.data.entries) {
			const previous = seen.get(entry.id);
			if (previous) problems.push(`id repetido "${entry.id}" (${previous} y ${path})`);
			seen.set(entry.id, path);
			entries.push(entry);
		}
	}

	if (problems.length) {
		throw new Error(`Contenido inválido:\n  ${problems.join('\n  ')}`);
	}
	return entries;
}

export const allEntries: Entry[] = load();

export function getEntry(id: string): Entry | undefined {
	return allEntries.find((e) => e.id === id);
}

export function entriesOfTheme(theme: string): Entry[] {
	return allEntries.filter((e) => e.theme === theme);
}

/** Article text and gender as shown on screen. */
function articleInfo(e: Entry): { article: string | null; gender: Gender | null } {
	if (e.type === 'noun') {
		if (e.gender === 'mf') {
			const [m, f] = e.articles ?? ['le', 'la'];
			return { article: m === f ? m : `${m}/${f}`, gender: 'mf' };
		}
		return { article: e.article ?? null, gender: e.gender };
	}
	if (e.type === 'phrase' && e.grammar.kind === 'nounPhrase') {
		return { article: e.grammar.article, gender: e.grammar.gender };
	}
	return { article: null, gender: null };
}

export function toCard(e: Entry): Card {
	const { article, gender } = articleInfo(e);
	return {
		id: e.id,
		word: e.word,
		type: e.type,
		level: e.level,
		theme: e.theme,
		translations: e.translations,
		article,
		gender,
		ai: isAiPhoto(e.theme, e.id, 1)
	};
}

/** Serialized search index (published as /search-index.json). */
export function buildSearchIndex(): string {
	const docs: SearchDoc[] = allEntries.map((e) => {
		const { article, gender } = articleInfo(e);
		const forms: string[] = [];
		if (e.type === 'noun') {
			forms.push(e.plural);
			if (e.feminine) forms.push(e.feminine.word, e.feminine.plural);
		}
		if (e.type === 'adjective') forms.push(...Object.values(e.forms));
		if (e.type === 'verb') forms.push(e.participle, ...Object.values(e.present));
		if (e.type === 'phrase' && e.grammar.kind === 'nounPhrase' && e.grammar.plural) {
			forms.push(e.grammar.plural);
		}
		return {
			id: e.id,
			word: e.word,
			forms: forms.join(' '),
			es: e.translations.es,
			en: e.translations.en,
			article: article ?? '',
			gender: gender ?? ''
		};
	});

	const index = new MiniSearch<SearchDoc>(searchOptions);
	index.addAll(docs);
	return JSON.stringify(index);
}

export { THEMES };
