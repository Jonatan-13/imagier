import es from '../../content/ui/es.json';
import en from '../../content/ui/en.json';

export type Lang = 'es' | 'en';
export type UiKey = keyof typeof es;

const dictionaries: Record<Lang, Record<string, string>> = { es, en };
const STORAGE_KEY = 'imagier.lang';

class I18n {
	/** Idioma de la interfaz. Empieza en español y se ajusta tras la hidratación (ver init). */
	lang = $state<Lang>('es');

	/** Se llama una vez en el navegador (onMount): lee la preferencia guardada o el idioma del navegador. */
	init() {
		let stored: string | null = null;
		try {
			stored = localStorage.getItem(STORAGE_KEY);
		} catch {
			/* el almacenamiento puede no estar disponible */
		}
		if (stored === 'es' || stored === 'en') {
			this.lang = stored;
		} else if (navigator.language?.toLowerCase().startsWith('en')) {
			this.lang = 'en';
		}
	}

	set(lang: Lang) {
		this.lang = lang;
		try {
			localStorage.setItem(STORAGE_KEY, lang);
		} catch {
			/* ignorar */
		}
	}
}

export const i18n = new I18n();

/** Texto de la interfaz en el idioma actual. `{n}` y similares se reemplazan con `vars`. */
export function t(key: UiKey, vars?: Record<string, string | number>): string {
	let text = dictionaries[i18n.lang][key] ?? dictionaries.es[key] ?? key;
	if (vars) {
		for (const [name, value] of Object.entries(vars)) {
			text = text.replaceAll(`{${name}}`, String(value));
		}
	}
	return text;
}
