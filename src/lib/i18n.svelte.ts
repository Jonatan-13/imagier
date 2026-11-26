import es from '../../content/ui/es.json';
import en from '../../content/ui/en.json';
import fr from '../../content/ui/fr.json';

/** Language of the translations (words, phrases, definitions). */
export type Lang = 'es' | 'en';
/** Language of the UI text (menus, titles…): the same one, or French if enabled. */
export type UiLang = Lang | 'fr';
export type UiKey = keyof typeof es;

const dictionaries: Record<UiLang, Record<string, string>> = { es, en, fr };
const LANG_KEY = 'imagier.lang';
const FR_KEY = 'imagier.fr';

class I18n {
	/** Language of the translations. Starts as Spanish and is adjusted after hydration (see init). */
	lang = $state<Lang>('es');

	/** If true, the UI text is in French (translations stay in `lang`). Enabled by default. */
	fr = $state(true);

	/** Language used for the UI texts. */
	ui = $derived<UiLang>(this.fr ? 'fr' : this.lang);

	/** Called once in the browser (onMount): reads the saved preferences. */
	init() {
		let storedLang: string | null = null;
		let storedFr: string | null = null;
		try {
			storedLang = localStorage.getItem(LANG_KEY);
			storedFr = localStorage.getItem(FR_KEY);
		} catch {
			/* storage may be unavailable */
		}
		if (storedLang === 'es' || storedLang === 'en') {
			this.lang = storedLang;
		} else if (navigator.language?.toLowerCase().startsWith('en')) {
			this.lang = 'en';
		}
		// With no saved preference it stays in French; it is only disabled if the user did so.
		if (storedFr === '0') this.fr = false;
		else if (storedFr === '1') this.fr = true;
	}

	setLang(lang: Lang) {
		this.lang = lang;
		try {
			localStorage.setItem(LANG_KEY, lang);
		} catch {
			/* ignorar */
		}
	}

	setFr(on: boolean) {
		this.fr = on;
		try {
			localStorage.setItem(FR_KEY, on ? '1' : '0');
		} catch {
			/* ignorar */
		}
	}
}

export const i18n = new I18n();

/** UI text. `{n}` and similar placeholders are replaced with `vars`. */
export function t(key: UiKey, vars?: Record<string, string | number>): string {
	let text = dictionaries[i18n.ui][key] ?? dictionaries.es[key] ?? key;
	if (vars) {
		for (const [name, value] of Object.entries(vars)) {
			text = text.replaceAll(`{${name}}`, String(value));
		}
	}
	return text;
}
