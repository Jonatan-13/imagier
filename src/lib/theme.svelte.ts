export type Theme = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'imagier.theme';
export const THEME_ORDER: Theme[] = ['system', 'light', 'dark'];

class ThemeState {
	/** Chosen appearance. "system" follows the device setting. */
	value = $state<Theme>('system');

	/** Called once in the browser (onMount). The script in app.html already applied the theme before painting. */
	init() {
		try {
			const stored = localStorage.getItem(STORAGE_KEY);
			if (stored === 'light' || stored === 'dark') this.value = stored;
		} catch {
			/* storage may be unavailable */
		}
	}

	set(theme: Theme) {
		this.value = theme;
		if (theme === 'system') {
			delete document.documentElement.dataset.theme;
		} else {
			document.documentElement.dataset.theme = theme;
		}
		try {
			if (theme === 'system') localStorage.removeItem(STORAGE_KEY);
			else localStorage.setItem(STORAGE_KEY, theme);
		} catch {
			/* ignorar */
		}
	}

	/** Pasa al siguiente: sistema → claro → oscuro → sistema. */
	next() {
		const i = THEME_ORDER.indexOf(this.value);
		this.set(THEME_ORDER[(i + 1) % THEME_ORDER.length]);
	}
}

export const theme = new ThemeState();
