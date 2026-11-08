import { THEMES, entriesOfTheme } from '$lib/server/vocab';

export function load() {
	return {
		themes: THEMES.map((theme) => ({ theme, count: entriesOfTheme(theme).length }))
	};
}
