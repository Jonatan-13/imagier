import type { Options } from 'minisearch';

export interface SearchDoc {
	id: string;
	word: string;
	/** Plural, feminine and other forms, so that "chevaux" finds "cheval". */
	forms: string;
	es: string;
	en: string;
	article: string;
	gender: string;
}

/** Lowercase and without accents: "élève", "eleve" and "ÉLÈVE" are the same. */
export const normalize = (s: string) =>
	s
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '');

/**
 * Options shared by the server (which builds the index at build time)
 * and the browser (which loads it). They must be identical on both sides.
 */
export const searchOptions: Options<SearchDoc> = {
	fields: ['word', 'forms', 'es', 'en'],
	storeFields: ['id', 'word', 'es', 'en', 'article', 'gender'],
	processTerm: normalize,
	searchOptions: {
		prefix: true,
		fuzzy: 0.2,
		boost: { word: 2 }
	}
};
