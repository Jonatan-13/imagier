import type { Options } from 'minisearch';

export interface SearchDoc {
	id: string;
	word: string;
	/** Plural, forma femenina y otras formas, para que "chevaux" encuentre "cheval". */
	forms: string;
	es: string;
	en: string;
	article: string;
	gender: string;
}

/** Minúsculas y sin tildes: "élève", "eleve" y "ÉLÈVE" son lo mismo. */
export const normalize = (s: string) =>
	s
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '');

/**
 * Opciones compartidas por el servidor (que construye el índice al compilar)
 * y el navegador (que lo carga). Deben ser idénticas en ambos lados.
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
