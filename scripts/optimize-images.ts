/**
 * Converts vocabulary photos and theme card illustrations to optimized WebP.
 *
 *   assets-src/<theme>/<id>-<n>.jpg   (originals, not in git)
 *   static/img/<theme>/<id>-<n>.webp  (optimized, committed to git)
 *   assets-src/themes/<theme>.png    (theme card originals)
 *   static/img/themes/<theme>.webp   (optimized theme cards)
 *   Theme cards also accept <theme>-dark originals and keep the suffix in the WebP.
 *
 *   npm run images                  processes only what is new or modified
 *   npm run images -- --theme=animals
 *   npm run images -- --force       redoes everything
 *   npm run images -- --missing     also lists the names of missing originals
 *
 * Idempotent: a photo is skipped if its WebP already exists and is newer than the original.
 * Original file names follow the usual convention: `<id>-<n>` with n starting at 1
 * (for example `assets-src/animals/chat-1.jpg`). The original extension can be any of EXTENSIONS.
 */
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { THEMES, vocabFileSchema } from '../src/lib/schema/vocab';
import { photosOnDisk, readCreditsFile, writeCreditsFile } from './credits-io';

/* ---------- Configuration ---------- */

const SRC_DIR = 'assets-src';
const OUT_DIR = 'static/img';
const VOCAB_DIR = 'content/vocab';
const THEME_CARDS = 'themes';
const QUALITY = 80;
const EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);
/**
 * Sizes generated per photo. Only one for now, with the usual name (`chat-1.webp`).
 * To add a thumbnail later: { suffix: '-thumb', width: 400 } (`chat-1-thumb.webp`).
 */
const SIZES: { suffix: string; width: number; height?: number }[] = [{ suffix: '', width: 1200 }];
const CARD_SIZES = [{ suffix: '', width: 960, height: 640 }];
const CARD_QUALITY = 85;
const isTheme = (name: string) => (THEMES as readonly string[]).includes(name);

/* ---------- Program ---------- */

const args = process.argv.slice(2);
const force = args.includes('--force');
const showMissing = args.includes('--missing');
const themeFilter = args.find((a) => a.startsWith('--theme='))?.slice('--theme='.length);

// 1. Which photos the vocabulary expects: id → { theme, how many photos the JSON declares }.
const entries = new Map<string, { theme: string; images: number }>();
for (const file of readdirSync(VOCAB_DIR).filter((f) => f.endsWith('.json'))) {
	const parsed = vocabFileSchema.safeParse(JSON.parse(readFileSync(join(VOCAB_DIR, file), 'utf8')));
	if (!parsed.success) {
		console.error(`✗ ${file} is not valid. Fix it first with: npm run validate`);
		process.exit(1);
	}
	for (const e of parsed.data.entries) entries.set(e.id, { theme: e.theme, images: e.images.length });
}

// 2. Create the folders for the originals.
for (const theme of THEMES) mkdirSync(join(SRC_DIR, theme), { recursive: true });
mkdirSync(join(SRC_DIR, THEME_CARDS), { recursive: true });

if (themeFilter && !isTheme(themeFilter)) {
	console.error(`✗ Unknown theme "${themeFilter}". Themes: ${THEMES.join(', ')}`);
	process.exit(1);
}

// 3. Walk the originals.
interface Job {
	theme: string;
	base: string; // "chat-1" for a photo, "animals" or "animals-dark" for a theme card
	src: string;
	mtime: number;
}
const jobs = new Map<string, Job>(); // key "theme/chat-1"
let problems = 0;
const warn = (msg: string) => console.warn(`⚠ ${msg}`);
const fail = (msg: string) => {
	problems++;
	console.error(`✗ ${msg}`);
};

for (const dirName of readdirSync(SRC_DIR, { withFileTypes: true })) {
	if (!dirName.isDirectory()) {
		warn(`${SRC_DIR}/${dirName.name}: photos must be inside a theme folder; ignored.`);
		continue;
	}
	const theme = dirName.name;
	const isCard = theme === THEME_CARDS;
	if (!isCard && !isTheme(theme)) {
		warn(`${SRC_DIR}/${theme}/: is not a valid theme (${THEMES.join(', ')}); ignored.`);
		continue;
	}
	if (themeFilter && !isCard && theme !== themeFilter) continue;

	for (const file of readdirSync(join(SRC_DIR, theme))) {
		const ext = extname(file).toLowerCase();
		if (!EXTENSIONS.has(ext)) {
			if (!file.startsWith('.')) warn(`${SRC_DIR}/${theme}/${file}: unsupported extension; ignored.`);
			continue;
		}
		const base = file.slice(0, -ext.length);
		if (isCard) {
			const cardTheme = base.replace(/-dark$/, '');
			if (themeFilter && cardTheme !== themeFilter) continue;
			if (!isTheme(cardTheme)) {
				fail(`${SRC_DIR}/${theme}/${file}: the name must be a theme ID with an optional -dark suffix (for example animals${ext} or animals-dark${ext}).`);
				continue;
			}
		} else {
			const m = /^(.+)-(\d+)$/.exec(base);
			if (!m) {
				fail(`${SRC_DIR}/${theme}/${file}: the name must be <id>-<n> (for example chat-1${ext}).`);
				continue;
			}
			const [, id, nStr] = m;
			const n = Number(nStr);
			const entry = entries.get(id);
			if (!entry) {
				fail(`${SRC_DIR}/${theme}/${file}: there is no entry with id "${id}".`);
				continue;
			}
			if (entry.theme !== theme) {
				fail(`${SRC_DIR}/${theme}/${file}: "${id}" belongs to theme "${entry.theme}"; move the photo to ${SRC_DIR}/${entry.theme}/.`);
				continue;
			}
			if (n < 1) {
				fail(`${SRC_DIR}/${theme}/${file}: numbering starts at 1.`);
				continue;
			}
			if (n > entry.images) {
				warn(`${file}: "${id}" declares ${entry.images} image(s) in the JSON; add the missing one(s) to "images" for it to be used.`);
			}
		}
		const src = join(SRC_DIR, theme, file);
		const key = `${theme}/${base}`;
		const mtime = statSync(src).mtimeMs;
		const prev = jobs.get(key);
		if (prev) {
			warn(`There are two originals for ${key} (${prev.src} and ${src}); using the most recent.`);
			if (prev.mtime >= mtime) continue;
		}
		jobs.set(key, { theme, base, src, mtime });
	}
}

// 4. Procesar.
let converted = 0;
let skipped = 0;
let bytesIn = 0;
let bytesOut = 0;

for (const job of [...jobs.values()].sort((a, b) => a.src.localeCompare(b.src))) {
	const isCard = job.theme === THEME_CARDS;
	const outputs = (isCard ? CARD_SIZES : SIZES).map((s) => ({ ...s, path: join(OUT_DIR, job.theme, `${job.base}${s.suffix}.webp`) }));
	const upToDate = outputs.every((o) => existsSync(o.path) && statSync(o.path).mtimeMs >= job.mtime);
	if (upToDate && !force) {
		skipped++;
		continue;
	}
	try {
		mkdirSync(join(OUT_DIR, job.theme), { recursive: true });
		const sizes: number[] = [];
		for (const o of outputs) {
			// rotate() applies the EXIF orientation; sharp strips the remaining metadata (e.g. GPS location).
			const info = await sharp(job.src)
				.rotate()
				.resize({ width: o.width, height: o.height, withoutEnlargement: true })
				.webp({ quality: isCard ? CARD_QUALITY : QUALITY })
				.toFile(o.path);
			sizes.push(info.size);
		}
		const inSize = statSync(job.src).size;
		bytesIn += inSize;
		bytesOut += sizes[0];
		converted++;
		console.log(`✓ ${job.theme}/${job.base}: ${kb(inSize)} → ${sizes.map(kb).join(' + ')}`);
	} catch (err) {
		fail(`${job.src}: ${(err as Error).message}`);
	}
}

// 5. Resumen.
console.log(`\nConverted: ${converted}. Unchanged: ${skipped}.`);
if (converted) console.log(`Total size of the first version: ${kb(bytesIn)} → ${kb(bytesOut)}.`);

// Credits: every optimized photo needs its entry in content/credits/images/<theme>.json.
// New ones are created empty and as `draft`; fill them in afterwards and set them to `reviewed`.
let createdCredits = 0;
for (const [theme, keys] of photosOnDisk()) {
	if (themeFilter && theme !== themeFilter) continue;
	const file = readCreditsFile(theme);
	let changed = false;
	for (const key of keys) {
		if (!file.images[key]) {
			file.images[key] = { status: 'draft', origin: 'stock' };
			createdCredits++;
			changed = true;
		}
	}
	if (changed) writeCreditsFile(file);
}
if (createdCredits) {
	console.log(
		`Credits: ${createdCredits} new draft entr(ies) in content/credits/images/. Fill in the author and URL of each one and set it to "reviewed".`
	);
}

// Entries without an original photo (within the filtered theme, if any).
const missingByTheme = new Map<string, string[]>();
for (const [id, e] of entries) {
	if (themeFilter && e.theme !== themeFilter) continue;
	for (let n = 1; n <= e.images; n++) {
		if (!jobs.has(`${e.theme}/${id}-${n}`)) {
			if (!missingByTheme.has(e.theme)) missingByTheme.set(e.theme, []);
			missingByTheme.get(e.theme)!.push(`${id}-${n}`);
		}
	}
}
for (const [theme, names] of missingByTheme) {
	console.log(`No original in ${SRC_DIR}/${theme}/: ${names.length} photo(s)${showMissing ? ' → ' + names.join(', ') : ''}`);
}
const missingCards = THEMES.filter((theme) => !themeFilter || theme === themeFilter)
	.flatMap((theme) => [theme, `${theme}-dark`])
	.filter((base) =>
		existsSync(join(OUT_DIR, THEME_CARDS, `${base}.webp`)) && !jobs.has(`${THEME_CARDS}/${base}`)
	);
if (missingCards.length) {
	console.log(`No original in ${SRC_DIR}/${THEME_CARDS}/: ${missingCards.length} theme card(s)${showMissing ? ' → ' + missingCards.join(', ') : ''}`);
}
if ((missingByTheme.size || missingCards.length) && !showMissing) console.log('(use --missing to see the names)');

process.exit(problems ? 1 : 0);

function kb(bytes: number): string {
	return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}
