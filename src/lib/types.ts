export type Gender = 'm' | 'f' | 'mf';

/** Lo mínimo que necesita una tarjeta (lista de un tema, resultados de búsqueda). */
export interface Card {
	id: string;
	word: string;
	type: 'noun' | 'verb' | 'adjective' | 'phrase';
	level: 'a1' | 'a2';
	theme: string;
	translations: { es: string; en: string };
	/** Texto del artículo tal como se muestra: "le", "l'", "le/la"… `null` si no aplica. */
	article: string | null;
	gender: Gender | null;
}
