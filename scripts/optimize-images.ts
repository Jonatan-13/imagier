/**
 * Converts original photos to optimized WebP, organized by theme.
 *
 *   assets-src/<theme>/<id>-<n>.jpg   (originals, not in git)
 *   static/img/<theme>/<id>-<n>.webp  (optimized, committed to git)
 *
 *   npm run images                  processes only what is new or modified
 *   npm run images -- --theme=animals
 *   npm run images -- --force       redoes everything
 *   npm run images -- --missing     also lists entries that have no original photo yet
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
const QUALITY = 80;
const EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);
/**
 * Sizes generated per photo. Only one for now, with the usual name (`chat-1.webp`).
 * To add a thumbnail later: { suffix: '-thumb', width: 400 } (`chat-1-thumb.webp`).
 */
const SIZES = [{ suffix: '', width: 1200 }];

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
		console.error(`✗ ${file} no es válido. Corrige primero con: npm run validate`);
		process.exit(1);
	}
	for (const e of parsed.data.entries) entries.set(e.id, { theme: e.theme, images: e.images.length });
}

// 2. Create the per-theme folders for the originals (so you know where to put the photos).
for (const theme of THEMES) mkdirSync(join(SRC_DIR, theme), { recursive: true });

if (themeFilter && !(THEMES as readonly string[]).includes(themeFilter)) {
	console.error(`✗ Tema desconocido "${themeFilter}". Temas: ${THEMES.join(', ')}`);
	process.exit(1);
}

// 3. Walk the originals.
interface Job {
	theme: string;
	base: string; // "chat-1"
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
		warn(`${SRC_DIR}/${dirName.name}: las fotos van dentro de una carpeta de tema; se ignora.`);
		continue;
	}
	const theme = dirName.name;
	if (!(THEMES as readonly string[]).includes(theme)) {
		warn(`${SRC_DIR}/${theme}/: no es un tema válido (${THEMES.join(', ')}); se ignora.`);
		continue;
	}
	if (themeFilter && theme !== themeFilter) continue;

	for (const file of readdirSync(join(SRC_DIR, theme))) {
		const ext = extname(file).toLowerCase();
		if (!EXTENSIONS.has(ext)) {
			if (!file.startsWith('.')) warn(`${SRC_DIR}/${theme}/${file}: extensión no admitida; se ignora.`);
			continue;
		}
		const base = file.slice(0, -ext.length);
		const m = /^(.+)-(\d+)$/.exec(base);
		if (!m) {
			fail(`${SRC_DIR}/${theme}/${file}: el nombre debe ser <id>-<n> (por ejemplo chat-1${ext}).`);
			continue;
		}
		const [, id, nStr] = m;
		const n = Number(nStr);
		const entry = entries.get(id);
		if (!entry) {
			fail(`${SRC_DIR}/${theme}/${file}: no existe ninguna entrada con id "${id}".`);
			continue;
		}
		if (entry.theme !== theme) {
			fail(`${SRC_DIR}/${theme}/${file}: "${id}" es del tema "${entry.theme}"; mueve la foto a ${SRC_DIR}/${entry.theme}/.`);
			continue;
		}
		if (n < 1) {
			fail(`${SRC_DIR}/${theme}/${file}: la numeración empieza en 1.`);
			continue;
		}
		if (n > entry.images) {
			warn(`${file}: "${id}" declara ${entry.images} imagen(es) en el JSON; añade la(s) que falte(n) en "images" para que se use.`);
		}
		const src = join(SRC_DIR, theme, file);
		const key = `${theme}/${base}`;
		const mtime = statSync(src).mtimeMs;
		const prev = jobs.get(key);
		if (prev) {
			warn(`Hay dos originales para ${key} (${prev.src} y ${src}); se usa el más reciente.`);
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
	const outputs = SIZES.map((s) => ({ ...s, path: join(OUT_DIR, job.theme, `${job.base}${s.suffix}.webp`) }));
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
				.resize({ width: o.width, withoutEnlargement: true })
				.webp({ quality: QUALITY })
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
console.log(`\nConvertidas: ${converted}. Sin cambios: ${skipped}.`);
if (converted) console.log(`Tamaño total de la primera versión: ${kb(bytesIn)} → ${kb(bytesOut)}.`);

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
		`Créditos: ${createdCredits} entrada(s) nueva(s) en draft (content/credits/images/). Completa autor y URL de cada una y pásala a "reviewed".`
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
	console.log(`Sin original en ${SRC_DIR}/${theme}/: ${names.length} foto(s)${showMissing ? ' → ' + names.join(', ') : ''}`);
}
if (missingByTheme.size && !showMissing) console.log('(usa --missing para ver los nombres)');

process.exit(problems ? 1 : 0);

function kb(bytes: number): string {
	return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}
