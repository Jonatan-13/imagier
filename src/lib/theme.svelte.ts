export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'imagier.theme';

class ThemeState {
	value = $state<Theme>('light');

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
		document.documentElement.dataset.theme = theme;
		try {
			localStorage.setItem(STORAGE_KEY, theme);
		} catch {
			/* storage may be unavailable */
		}
	}

	next() {
		this.set(this.value === 'light' ? 'dark' : 'light');
	}
}

export const theme = new ThemeState();
