/**
 * Generates the audio (MP3) of every word and example sentence with Google Cloud Text-to-Speech.
 *
 *   npm run audio                  generates only what is missing or changed
 *   npm run audio -- --dry-run     shows what it would do, without asking for the key or calling Google
 *   npm run audio -- --theme=animals
 *   npm run audio -- --force       regenerates everything (spends characters of the quota)
 *
 * Output: `static/audio/<theme>/<name>.slow.mp3` (one folder per theme, like `content/vocab/`).
 *
 * Idempotent: `content/audio-manifest.json` stores, per theme and file name, a hash of
 * (voice + speed + text). A file is regenerated only if its MP3 is missing or its hash changed,
 * so changing the voice or the speed regenerates everything. If nothing is pending, the script
 * does not even ask for the API key.
 *
 * The API key is requested on the console without echoing it and lives only in memory:
 * it is never written to any file.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { vocabFileSchema, type Entry } from '../src/lib/schema/vocab';
import { slug } from '../src/lib/schema/paths';

/* ---------- Configuration ---------- */

const VOICE = { languageCode: 'fr-FR', name: 'fr-FR-Neural2-F' };
const SPEAKING_RATE = 0.75;
/** Goes into the file name (`chat.slow.mp3`). A future normal-speed pass would use another suffix. */
const SPEED = 'slow';
const ENDPOINT = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const VOCAB_DIR = 'content/vocab';
const OUT_DIR = 'static/audio';
const MANIFEST_PATH = 'content/audio-manifest.json';
/** Monthly free quota of Neural2 (characters). Only used to print a warning. */
const FREE_CHARS_PER_MONTH = 1_000_000;

/* ---------- What text is spoken ---------- */

function withArticle(article: string, word: string): string {
	return article === "l'" ? `l'${word}` : `${article} ${word}`;
}

/** The word as it is heard: nouns and noun phrases carry their article (hearing *le chat* teaches the gender). */
function spokenWord(e: Entry): string {
	if (e.type === 'noun') {
		if (e.gender === 'mf') {
			const [m, f] = e.articles!;
			return m === f ? withArticle(m, e.word) : e.word;
		}
		return withArticle(e.article!, e.word);
	}
	if (e.type === 'phrase' && e.grammar.kind === 'nounPhrase') {
		return withArticle(e.grammar.article, e.word);
	}
	return e.word;
}

interface Item {
	/** File name without the suffix: `chat`, `chat.ex1`, `chatte`. */
	name: string;
	text: string;
	theme: string;
}

function itemsFor(e: Entry): Item[] {
	const items: Item[] = [{ name: e.id, text: spokenWord(e), theme: e.theme }];
	e.examples.forEach((ex, i) => items.push({ name: `${e.id}.ex${i + 1}`, text: ex.fr, theme: e.theme }));
	if (e.type === 'noun' && e.feminine) {
		items.push({
			name: slug(e.feminine.word),
			text: withArticle(e.feminine.article, e.feminine.word),
			theme: e.theme
		});
	}
	return items;
}

/* ---------- Manifest ---------- */

interface ManifestFile {
	text: string;
	hash: string;
}
/** theme → file name → { text, hash } */
type ManifestFiles = Record<string, Record<string, ManifestFile>>;
interface Manifest {
	voice: string;
	speakingRate: number;
	files: ManifestFiles;
}

/** Unique key of an audio: theme + name (used to detect duplicates and in the console output). */
const keyOf = (i: Item) => `${i.theme}/${i.name}`;

const hashOf = (text: string) =>
	createHash('sha256').update(`${VOICE.name}|${SPEAKING_RATE}|${text}`).digest('hex').slice(0, 16);

const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Reads the manifest. It also accepts the old flat format (`"theme/name": { text, hash }`) and converts it. */
function loadManifest(): Manifest {
	const files: ManifestFiles = {};
	if (existsSync(MANIFEST_PATH)) {
		const raw = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as { files?: Record<string, unknown> };
		for (const [key, value] of Object.entries(raw.files ?? {})) {
			if (typeof (value as Partial<ManifestFile>).hash === 'string') {
				// Old flat format.
				const [theme, ...rest] = key.split('/');
				if (rest.length) (files[theme] ??= {})[rest.join('/')] = value as ManifestFile;
			} else {
				files[key] = { ...(files[key] ?? {}), ...(value as Record<string, ManifestFile>) };
			}
		}
	}
	return { voice: VOICE.name, speakingRate: SPEAKING_RATE, files };
}

function saveManifest(m: Manifest) {
	const files: ManifestFiles = {};
	for (const theme of Object.keys(m.files).sort(byCode)) {
		files[theme] = Object.fromEntries(Object.entries(m.files[theme]).sort(([a], [b]) => byCode(a, b)));
	}
	const out: Manifest = { voice: VOICE.name, speakingRate: SPEAKING_RATE, files };
	writeFileSync(MANIFEST_PATH, JSON.stringify(out, null, '\t') + '\n');
}

/* ---------- API key (not echoed) ---------- */

function readSecret(prompt: string): Promise<string> {
	return new Promise((resolve) => {
		const stdin = process.stdin;
		process.stdout.write(prompt);

		// Piped input (e.g. in tests): read one line.
		if (!stdin.isTTY) {
			let buf = '';
			stdin.setEncoding('utf8');
			stdin.on('data', (d) => (buf += d));
			stdin.on('end', () => {
				process.stdout.write('\n');
				resolve(buf.split(/\r?\n/)[0].trim());
			});
			return;
		}

		let value = '';
		stdin.setRawMode(true);
		stdin.resume();
		stdin.setEncoding('utf8');
		const finish = () => {
			stdin.off('data', onData);
			stdin.setRawMode(false);
			stdin.pause();
			process.stdout.write('\n');
		};
		const onData = (chunk: string) => {
			if (chunk.startsWith('\u001b')) return; // special keys (arrows, etc.)
			for (const ch of chunk) {
				if (ch === '\r' || ch === '\n') {
					finish();
					resolve(value.trim());
					return;
				}
				if (ch === '\u0003') {
					finish();
					process.exit(130); // Ctrl+C
				}
				if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
				else if (ch >= ' ') value += ch;
			}
		};
		stdin.on('data', onData);
	});
}

/* ---------- Call to Google ---------- */

class TtsError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function synthesize(text: string, apiKey: string): Promise<Buffer> {
	for (let attempt = 1; ; attempt++) {
		const res = await fetch(ENDPOINT, {
			method: 'POST',
			// The key goes in a header (not in the URL) so it does not end up in any URL log.
			headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
			body: JSON.stringify({
				input: { text },
				voice: VOICE,
				audioConfig: { audioEncoding: 'MP3', speakingRate: SPEAKING_RATE }
			})
		});
		if (res.ok) {
			const json = (await res.json()) as { audioContent?: string };
			if (!json.audioContent) throw new TtsError('respuesta sin audioContent', res.status);
			return Buffer.from(json.audioContent, 'base64');
		}
		const retriable = res.status === 429 || res.status >= 500;
		if (retriable && attempt < 4) {
			await sleep(1000 * 2 ** attempt);
			continue;
		}
		const body = (await res.text()).replaceAll(apiKey, '***').slice(0, 400);
		throw new TtsError(`HTTP ${res.status}: ${body}`, res.status);
	}
}

/* ---------- Program ---------- */

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const themeFilter = args.find((a) => a.startsWith('--theme='))?.slice('--theme='.length);

// 1. Read the vocabulary.
const items: Item[] = [];
for (const file of readdirSync(VOCAB_DIR).filter((f) => f.endsWith('.json')).sort()) {
	const parsed = vocabFileSchema.safeParse(JSON.parse(readFileSync(join(VOCAB_DIR, file), 'utf8')));
	if (!parsed.success) {
		console.error(`✗ ${file} no es válido. Corrige primero con: npm run validate`);
		process.exit(1);
	}
	for (const e of parsed.data.entries) items.push(...itemsFor(e));
}

// Two different entries cannot produce the same file (same theme and name) with different texts.
const byKey = new Map<string, string>();
for (const it of items) {
	const prev = byKey.get(keyOf(it));
	if (prev !== undefined && prev !== it.text) {
		console.error(`✗ El audio "${keyOf(it)}" sale dos veces con textos distintos ("${prev}" y "${it.text}").`);
		process.exit(1);
	}
	byKey.set(keyOf(it), it.text);
}
const unique = [...new Map(items.map((i) => [keyOf(i), i])).values()];
const selected = themeFilter ? unique.filter((i) => i.theme === themeFilter) : unique;
if (themeFilter && selected.length === 0) {
	console.error(`✗ No hay audios para el tema "${themeFilter}".`);
	process.exit(1);
}

// 2. Decide what is missing.
mkdirSync(OUT_DIR, { recursive: true });
const manifest = loadManifest();
const fileOf = (i: Item) => join(OUT_DIR, i.theme, `${i.name}.${SPEED}.mp3`);
const pending = selected.filter(
	(i) => force || !existsSync(fileOf(i)) || manifest.files[i.theme]?.[i.name]?.hash !== hashOf(i.text)
);
const chars = pending.reduce((n, i) => n + i.text.length, 0);

console.log(
	`${selected.length} audios en total · ${selected.length - pending.length} al día · ${pending.length} pendientes (${chars} caracteres).`
);

// Files that no longer correspond to any entry (they are not deleted; only reported).
const known = new Set(unique.map((i) => `${i.theme}/${i.name}.${SPEED}.mp3`));
const orphans: string[] = [];
for (const d of readdirSync(OUT_DIR, { withFileTypes: true })) {
	if (d.isDirectory()) {
		for (const f of readdirSync(join(OUT_DIR, d.name))) {
			if (f.endsWith(`.${SPEED}.mp3`) && !known.has(`${d.name}/${f}`)) orphans.push(`${d.name}/${f}`);
		}
	} else if (d.name.endsWith(`.${SPEED}.mp3`)) {
		orphans.push(d.name); // loose MP3 in the root (old structure without per-theme folders)
	}
}
if (orphans.length) console.log(`Sin entrada en el JSON (puedes borrarlos a mano): ${orphans.join(', ')}`);

if (pending.length === 0) process.exit(0);
if (dryRun) {
	for (const i of pending) console.log(`  · ${i.name}: "${i.text}"`);
	process.exit(0);
}
if (chars > FREE_CHARS_PER_MONTH) {
	console.log(`⚠ ${chars} caracteres superan la cuota gratuita mensual (${FREE_CHARS_PER_MONTH}).`);
}

// 3. Ask for the key and generate.
const apiKey = await readSecret('Clave de API de Google Cloud Text-to-Speech (no se mostrará): ');
if (!apiKey) {
	console.error('✗ No se escribió ninguna clave.');
	process.exit(1);
}

let done = 0;
let failed = 0;
for (const item of pending) {
	try {
		const audio = await synthesize(item.text, apiKey);
		mkdirSync(join(OUT_DIR, item.theme), { recursive: true });
		writeFileSync(fileOf(item), audio);
		(manifest.files[item.theme] ??= {})[item.name] = { text: item.text, hash: hashOf(item.text) };
		saveManifest(manifest); // saved after every file: if something fails, what was done is not lost
		done++;
		console.log(`✓ [${done + failed}/${pending.length}] ${keyOf(item)}`);
	} catch (err) {
		failed++;
		const status = err instanceof TtsError ? err.status : 0;
		console.error(`✗ ${item.name}: ${(err as Error).message}`);
		if (status === 400 || status === 401 || status === 403) {
			console.error('La clave parece inválida o sin permiso para Cloud Text-to-Speech. Se detiene la ejecución.');
			break;
		}
	}
}

console.log(`\nGenerados: ${done}. Con error: ${failed}.`);
process.exit(failed ? 1 : 0);
