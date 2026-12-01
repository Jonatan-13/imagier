import type { Entry } from './schema/vocab';

export type Gender = 'm' | 'f' | 'mf';

/** The minimum a card needs (theme list, search results). */
export interface Card {
	id: string;
	word: string;
	type: Entry['type'];
	level: 'a1' | 'a2';
	theme: string;
	translations: { es: string; en: string };
	/** Article text as shown: "le", "l'", "le/la"… `null` if not applicable. */
	article: string | null;
	gender: Gender | null;
	/** Is the first photo AI-generated? (shows the "AI" badge) */
	ai?: boolean;
}
