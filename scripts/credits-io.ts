/**
 * Reading and writing the credits registry (content/credits/) and finding the
 * optimized photos that exist in static/img/. Used by `validate.ts` and `optimize-images.ts`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CREDITS_DIR = 'content/credits';
export const IMAGES_DIR = `${CREDITS_DIR}/images`;
export const TOOLS_PATH = `${CREDITS_DIR}/tools.json`;
export const PHOTOS_DIR = 'static/img';

export interface RawCreditsFile {
	theme: string;
	images: Record<string, Record<string, unknown>>;
	[key: string]: unknown;
}

export const creditsPath = (theme: string) => join(IMAGES_DIR, `${theme}.json`);

/** Reads the credits file of a theme without validating it (validate.ts does that). If it does not exist, returns an empty one. */
export function readCreditsFile(theme: string): RawCreditsFile {
	const path = creditsPath(theme);
	if (!existsSync(path)) return { theme, images: {} };
	try {
		const raw = JSON.parse(readFileSync(path, 'utf8')) as RawCreditsFile;
		return { ...raw, theme: raw.theme ?? theme, images: raw.images ?? {} };
	} catch (err) {
		throw new Error(`${path}: ${(err as Error).message}`);
	}
}

/** Saves the file with photos in natural order (chat-1, chat-2, chat-10…). */
export function writeCreditsFile(file: RawCreditsFile) {
	mkdirSync(IMAGES_DIR, { recursive: true });
	const images = Object.fromEntries(
		Object.entries(file.images).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
	);
	writeFileSync(creditsPath(file.theme), JSON.stringify({ ...file, images }, null, '\t') + '\n');
}

/** Keys (`chat-1`) of the optimized photos in static/img/<theme>/, grouped by theme. */
export function photosOnDisk(): Map<string, string[]> {
	const result = new Map<string, string[]>();
	if (!existsSync(PHOTOS_DIR)) return result;
	for (const dir of readdirSync(PHOTOS_DIR, { withFileTypes: true })) {
		if (!dir.isDirectory()) continue;
		const keys: string[] = [];
		for (const file of readdirSync(join(PHOTOS_DIR, dir.name))) {
			const m = /^(.+-\d+)\.webp$/.exec(file); // an extra size such as chat-1-thumb.webp does not count as another photo
			if (m) keys.push(m[1]);
		}
		if (keys.length) result.set(dir.name, keys.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));
	}
	return result;
}
