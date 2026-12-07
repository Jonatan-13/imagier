import { THEMES, getEntry } from '$lib/server/vocab';
import { SOURCE_INFO } from '$lib/schema/credits';
import { allCredits, currentTools, getThemeIllustrationCredit, getTool } from '$lib/server/credits';

interface PhotoItem {
	key: string;
	id: string;
	n: number;
	theme: string;
	word: string;
	author: string;
	authorUrl: string | null;
	source: string;
	url: string;
}

interface AiItem {
	key: string;
	id: string;
	n: number;
	theme: string;
	word: string;
	tool: string;
	model: string | null;
	date: string | null;
}

/** `chat-1` → { id: 'chat', n: 1 } */
function splitKey(key: string): { id: string; n: number } {
	const m = /^(.*)-(\d+)$/.exec(key)!;
	return { id: m[1], n: Number(m[2]) };
}

export function load() {
	const photos: PhotoItem[] = [];
	const ai: AiItem[] = [];

	for (const { theme, key, credit } of allCredits()) {
		// Only reviewed credits are shown (a draft has no data yet), and only if the word exists.
		if (credit.status !== 'reviewed') continue;
		const { id, n } = splitKey(key);
		const entry = getEntry(id);
		if (!entry || entry.theme !== theme) continue;
		const base = { key, id, n, theme, word: entry.word };

		if (credit.origin === 'stock') {
			if (!credit.source || !credit.author || !credit.url) continue;
			photos.push({
				...base,
				author: credit.author,
				authorUrl: credit.authorUrl ?? null,
				source: SOURCE_INFO[credit.source].name,
				url: credit.url
			});
		} else {
			ai.push({
				...base,
				tool: (credit.toolTermsRef && getTool(credit.toolTermsRef)?.name) || '',
				model: credit.model ?? null,
				date: credit.date ?? null
			});
		}
	}

	const order = (a: { theme: string; key: string }, b: { theme: string; key: string }) =>
		THEMES.indexOf(a.theme as (typeof THEMES)[number]) - THEMES.indexOf(b.theme as (typeof THEMES)[number]) ||
		a.key.localeCompare(b.key, 'en', { numeric: true });
	photos.sort(order);
	ai.sort(order);

	const photosByTheme = THEMES.map((theme) => ({
		theme,
		artwork: [getArtwork(theme), getArtwork(`${theme}-dark`, true)].filter((artwork) => artwork !== null),
		photos: photos.filter((photo) => photo.theme === theme)
	})).filter((group) => group.artwork.length || group.photos.length);

	return {
		photosByTheme,
		ai,
		audio: currentTools('audio').map(({ name, model }) => ({
			name,
			model: Array.isArray(model) ? model.join(' · ') : model ?? null
		}))
	};
}

function getArtwork(basename: string, dark = false) {
	const credit = getThemeIllustrationCredit(basename);
	if (!credit) return null;

	const details = credit.origin === 'ai'
		? {
			origin: credit.origin,
			tool: credit.toolTermsRef ? getTool(credit.toolTermsRef)?.name : undefined,
			model: credit.model,
			date: credit.date,
			prompt: credit.promptSummary ?? credit.prompt,
			isSummary: Boolean(credit.promptSummary)
		}
		: {
			origin: credit.origin,
			author: credit.author,
			authorUrl: credit.authorUrl,
			source: credit.source ? SOURCE_INFO[credit.source].name : undefined,
			url: credit.url
		};
	return { basename, dark, status: credit.status, ...details };
}
