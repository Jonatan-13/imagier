/**
 * Compares the entries of content/vocab/ with Wiktionnaire (gender, plural, feminine, past participle,
 * auxiliary and present of verbs, adjective forms) and reports the differences. It only reads:
 * it never changes the vocabulary. Run it by hand; it is not part of the deployment.
 *
 *   npm run verify:wiktionary                        every entry
 *   npm run verify:wiktionary -- --theme=animals     one theme
 *   npm run verify:wiktionary -- --id=cheval         one entry
 *   npm run verify:wiktionary -- --offline           use only what is already in the cache
 *   npm run verify:wiktionary -- --refresh           fetch again, ignoring the cache
 *   npm run verify:wiktionary -- --verbose           also print the fields that are fine
 *   npm run verify:wiktionary -- --show=cheval       print the cached French section of a page (to see why a check failed)
 *
 * Needs WIKTIONARY_CONTACT (an email or a URL) so the requests identify you, as Wikimedia asks. Put it in a
 * `.env` file in the project root (git ignores it; see `.env.example`) or set it as an environment variable
 * (the environment wins over the file). It is only sent in the User-Agent header and this script never writes it to a file.
 * Reads content/wiktionary-exceptions.json (differences you have accepted). Details: docs/wiktionary.md
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { THEMES, vocabFileSchema, type Entry } from '../src/lib/schema/vocab';
import { wiktionaryExceptionsFileSchema, type WiktionaryException } from '../src/lib/schema/wiktionary';
import { applyExceptions, checkEntry, type Context, type FieldResult, type PageRecord } from './wiktionary-check';
import { extractFrench, passeComposeFirstPerson } from './wiktionary-parse';

// Reads variables such as WIKTIONARY_CONTACT from a `.env` file in the project root, if there is one.
// Variables that are already set in the environment are not overwritten.
if (existsSync('.env')) {
	try {
		process.loadEnvFile('.env');
	} catch (err) {
		console.warn(`Could not read .env: ${(err as Error).message}`);
	}
}

const API = 'https://fr.wiktionary.org/w/api.php';
const VOCAB_DIR = 'content/vocab';
const EXCEPTIONS_FILE = 'content/wiktionary-exceptions.json';
const CACHE_DIR = '.cache/wiktionary';
const CACHE_FILE = `${CACHE_DIR}/pages.json`;
const REPORT_FILE = '.cache/wiktionary-report.txt';
/** Titles per request (the API accepts up to 50). */
const BATCH = 20;
/** Minimum pause between two requests. */
const PAUSE_MS = 1500;
/** The checks need pages in several steps (lemma → forms → feminine forms…); this is the safety limit. */
const MAX_ROUNDS = 8;
/** Console: how many "could not verify" lines to print before pointing to the report. */
const MAX_UNVERIFIED_LINES = 40;

/* ---------- Arguments ---------- */

const KNOWN_FLAGS = ['offline', 'refresh', 'verbose', 'help'];
const KNOWN_OPTIONS = ['theme', 'id', 'show'];
const args = process.argv.slice(2);
for (const a of args) {
	const m = /^--([a-z]+)(=.*)?$/.exec(a);
	if (!m || !(m[2] ? KNOWN_OPTIONS : KNOWN_FLAGS).includes(m[1])) {
		console.error(`Unknown argument: ${a}\nSee the header of scripts/verify-wiktionary.ts or docs/wiktionary.md.`);
		process.exit(1);
	}
}
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const offline = flag('offline');
const refresh = flag('refresh');
const verbose = flag('verbose');

if (flag('help')) {
	console.log(
		[
			'npm run verify:wiktionary -- [options]',
			'  --theme=<theme>   only that theme',
			'  --id=<id>         only that entry',
			'  --offline         use only the cache, no requests',
			'  --refresh         fetch again, ignoring the cache',
			'  --verbose         also print the fields that are fine',
			'  --show=<title>    print the cached French section of a Wiktionnaire page',
			'Needs WIKTIONARY_CONTACT (email or URL) to fetch pages: in a .env file or as an environment variable.'
		].join('\n')
	);
	process.exit(0);
}

/* ---------- Cache and store ---------- */

interface CachedPage extends PageRecord {
	fetchedAt: string;
}
interface CacheFile {
	version: 2;
	pages: Record<string, CachedPage>;
}

function loadCache(): CacheFile {
	if (!existsSync(CACHE_FILE)) return { version: 2, pages: {} };
	try {
		const data = JSON.parse(readFileSync(CACHE_FILE, 'utf8')) as { version: number; pages?: CacheFile['pages'] };
		if (!data.pages || (data.version !== 1 && data.version !== 2)) return { version: 2, pages: {} };
		// Version 1 kept the whole wikitext of the `Conjugaison:` pages; they are fetched again in the new way.
		if (data.version === 1) for (const title of Object.keys(data.pages)) if (title.startsWith('Conjugaison:')) delete data.pages[title];
		return { version: 2, pages: data.pages };
	} catch {
		return { version: 2, pages: {} }; // a broken cache is only a cache: start again
	}
}

function saveCache() {
	mkdirSync(CACHE_DIR, { recursive: true });
	writeFileSync(CACHE_FILE, JSON.stringify(cache), 'utf8');
}

const cache = loadCache();
/** Titles fetched during this run (with --refresh, older cached copies are ignored). */
const fresh = new Set<string>();
/** Titles the checks asked for that are not loaded. */
const wanted = new Set<string>();

const store = {
	get(title: string): PageRecord | undefined {
		const cached = cache.pages[title];
		if (offline) return cached;
		if (cached && (!refresh || fresh.has(title))) return cached;
		wanted.add(title);
		return undefined;
	}
};

/* ---------- Fetching ---------- */

interface ApiPage {
	title: string;
	missing?: boolean;
	invalid?: boolean;
	revisions?: { slots?: { main?: { content?: string } } }[];
}
interface ApiResponse {
	error?: { code: string; info?: string };
	query?: {
		normalized?: { from: string; to: string }[];
		redirects?: { from: string; to: string }[];
		pages?: ApiPage[];
	};
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let lastRequestAt = 0;

function retryDelay(res: Response | null, attempt: number): number {
	const header = Number(res?.headers.get('retry-after'));
	return Math.min(60_000, header > 0 ? header * 1000 : 3000 * 2 ** attempt);
}

/** One API call, with the pause between requests and the retries when the server is busy. */
async function call<T extends { error?: { code: string; info?: string } }>(params: URLSearchParams, userAgent: string): Promise<T> {
	let lastError = '';
	for (let attempt = 0; attempt < 5; attempt++) {
		const wait = lastRequestAt + PAUSE_MS - Date.now();
		if (wait > 0) await sleep(wait);
		let res: Response | null = null;
		try {
			res = await fetch(`${API}?${params}`, {
				headers: { 'User-Agent': userAgent, Accept: 'application/json' },
				signal: AbortSignal.timeout(30_000)
			});
		} catch (err) {
			lastError = (err as Error).message;
			lastRequestAt = Date.now();
			await sleep(retryDelay(null, attempt));
			continue;
		}
		lastRequestAt = Date.now();
		if (res.status === 429 || res.status >= 500) {
			lastError = `HTTP ${res.status}`;
			await sleep(retryDelay(res, attempt));
			continue;
		}
		if (!res.ok) throw new Error(`HTTP ${res.status} from fr.wiktionary.org`);
		const data = (await res.json()) as T;
		if (data.error?.code === 'maxlag') {
			lastError = 'the server is busy (maxlag)';
			await sleep(retryDelay(res, attempt));
			continue;
		}
		if (data.error) throw new Error(`${data.error.code}: ${data.error.info ?? ''}`);
		return data;
	}
	throw new Error(`fr.wiktionary.org did not answer after several attempts (${lastError})`);
}

function request(titles: string[], userAgent: string): Promise<ApiResponse> {
	return call<ApiResponse>(
		new URLSearchParams({
			action: 'query',
			format: 'json',
			formatversion: '2',
			redirects: '1',
			maxlag: '5',
			prop: 'revisions',
			rvprop: 'content',
			rvslots: 'main',
			titles: titles.join('|')
		}),
		userAgent
	);
}

/**
 * A `Conjugaison:` page only holds a template call, so the auxiliary is not in its wikitext: the API expands
 * the page and only the first person of the passé composé (`je suis allé`) is kept in the cache.
 */
async function conjugationRecord(title: string, userAgent: string): Promise<PageRecord> {
	const data = await call<{ error?: { code: string; info?: string }; expandtemplates?: { wikitext?: string } }>(
		new URLSearchParams({
			action: 'expandtemplates',
			format: 'json',
			formatversion: '2',
			maxlag: '5',
			prop: 'wikitext',
			text: `{{:${title}}}`
		}),
		userAgent
	);
	const expanded = data.expandtemplates?.wikitext ?? '';
	// A page that does not exist expands to a red link instead of a conjugation table.
	if (!/Passé composé/i.test(expanded)) return { exists: false, text: null };
	return { exists: true, text: passeComposeFirstPerson(expanded) };
}

/** The record of each requested title, following normalization and redirects. */
function recordsFrom(titles: string[], data: ApiResponse): Record<string, PageRecord> {
	const q = data.query ?? {};
	const out: Record<string, PageRecord> = {};
	for (const title of titles) {
		const normalized = q.normalized?.find((n) => n.from === title)?.to ?? title;
		const target = q.redirects?.find((r) => r.from === normalized)?.to ?? normalized;
		const page = q.pages?.find((p) => p.title === target);
		const content = page?.revisions?.[0]?.slots?.main?.content;
		const exists = !!page && !page.missing && !page.invalid && content !== undefined;
		const text = !exists ? null : extractFrench(content!);
		out[title] = { exists, text, ...(target !== normalized ? { redirectedTo: target } : {}) };
	}
	return out;
}

async function fetchPages(titles: string[]): Promise<void> {
	const contact = process.env.WIKTIONARY_CONTACT?.trim();
	if (!contact) {
		console.error(
			[
				'WIKTIONARY_CONTACT is not set. Wikimedia asks API clients to identify themselves with a contact (an email or a URL).',
				'Put it in a file named .env in the project root (git ignores it), as a line like:',
				'    WIKTIONARY_CONTACT=you@example.com',
				'or set it for this session. In PowerShell:',
				'    $env:WIKTIONARY_CONTACT = "you@example.com"',
				'It is only sent in the User-Agent header; this script never writes it to any file.',
				'To work with what is already cached, use --offline.'
			].join('\n')
		);
		process.exit(1);
	}
	const userAgent = `imagier-verify/1.0 (${contact}) Node.js/${process.versions.node}`;
	console.log(`Fetching ${titles.length} page${titles.length === 1 ? '' : 's'} from fr.wiktionary.org…`);
	const now0 = new Date().toISOString();
	for (const title of titles.filter((t) => t.startsWith('Conjugaison:'))) {
		cache.pages[title] = { ...(await conjugationRecord(title, userAgent)), fetchedAt: now0 };
		fresh.add(title);
		saveCache();
	}
	const normal = titles.filter((t) => !t.startsWith('Conjugaison:'));
	for (let i = 0; i < normal.length; i += BATCH) {
		const batch = normal.slice(i, i + BATCH);
		const records = recordsFrom(batch, await request(batch, userAgent));
		const now = new Date().toISOString();
		for (const [title, record] of Object.entries(records)) {
			cache.pages[title] = { ...record, fetchedAt: now };
			fresh.add(title);
		}
		saveCache(); // an interrupted run keeps what it already fetched
	}
}

/* ---------- Content ---------- */

function loadEntries(): Entry[] {
	const entries: Entry[] = [];
	for (const file of readdirSync(VOCAB_DIR).filter((f) => f.endsWith('.json')).sort()) {
		const parsed = vocabFileSchema.safeParse(JSON.parse(readFileSync(join(VOCAB_DIR, file), 'utf8')));
		if (!parsed.success) throw new Error(`${file} is not valid. Run npm run validate first.`);
		entries.push(...parsed.data.entries);
	}
	return entries;
}

function loadExceptions(allIds: Set<string>, fullRun: boolean): { list: WiktionaryException[]; warnings: string[] } {
	const warnings: string[] = [];
	if (!existsSync(EXCEPTIONS_FILE)) return { list: [], warnings };
	const parsed = wiktionaryExceptionsFileSchema.safeParse(JSON.parse(readFileSync(EXCEPTIONS_FILE, 'utf8')));
	if (!parsed.success) {
		const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
		throw new Error(`${EXCEPTIONS_FILE} is not valid:\n${issues}`);
	}
	const seen = new Set<string>();
	for (const ex of parsed.data.exceptions) {
		const key = `${ex.id}::${ex.field}`;
		if (seen.has(key)) warnings.push(`${EXCEPTIONS_FILE}: "${ex.id}" · ${ex.field} appears twice; only the first applies`);
		seen.add(key);
		if (fullRun && !allIds.has(ex.id)) warnings.push(`${EXCEPTIONS_FILE}: there is no entry "${ex.id}"`);
	}
	return { list: parsed.data.exceptions, warnings };
}

/* ---------- Report ---------- */

const quote = (v: string) => `"${v}"`;

function describe(r: FieldResult): string {
	const base = `${r.word} (${r.id}) · ${r.field} ${quote(r.entryValue)}`;
	const tail = r.status === 'accepted' ? `accepted: ${r.acceptedNote}` : r.message;
	return `${base} — ${tail}`;
}

function buildReport(results: FieldResult[], context: { entries: number; unused: WiktionaryException[]; unsupported: Context['unsupported']; warnings: string[] }): string {
	const by = (s: FieldResult['status']) => results.filter((r) => r.status === s);
	const section = (title: string, rows: FieldResult[]) =>
		rows.length ? [`== ${title} (${rows.length}) ==`, ...rows.map(describe), ''] : [];
	const lines = [
		`Wiktionnaire check — ${new Date().toISOString()}`,
		`Entries: ${context.entries} · fields checked: ${results.length}`,
		`ok ${by('ok').length} · check this ${by('check').length} · could not verify ${by('unverified').length} · accepted ${by('accepted').length}`,
		'',
		...section('CHECK THIS: Wiktionnaire disagrees', by('check')),
		...section('COULD NOT VERIFY', by('unverified')),
		...section('ACCEPTED (content/wiktionary-exceptions.json)', by('accepted')),
		...section('OK', by('ok'))
	];
	if (context.unsupported.size) {
		lines.push('== Inflection templates not understood (extend scripts/wiktionary-parse.ts) ==');
		for (const [name, ids] of [...context.unsupported].sort(([a], [b]) => a.localeCompare(b))) {
			lines.push(`{{${name}}} — ${[...ids].sort().join(', ')}`);
		}
		lines.push('');
	}
	if (context.unused.length || context.warnings.length) {
		lines.push('== Exceptions file ==');
		for (const ex of context.unused) {
			lines.push(`unused: ${ex.id} · ${ex.field} ${quote(ex.value)} (the entry changed, or the field is now fine)`);
		}
		lines.push(...context.warnings, '');
	}
	return lines.join('\n');
}

/* ---------- Main ---------- */

async function main() {
	const showTitle = option('show');
	if (showTitle) {
		if (!store.get(showTitle) && !offline) {
			await fetchPages([...wanted]);
			wanted.clear();
		}
		const page = store.get(showTitle);
		if (!page) console.log(`"${showTitle}" is not in the cache.`);
		else if (!page.exists) console.log(`Wiktionnaire has no page "${showTitle}".`);
		else console.log(page.text ?? `The page "${showTitle}" has no French section.`);
		return;
	}

	let entries = loadEntries();
	const allIds = new Set(entries.map((e) => e.id));
	const theme = option('theme');
	const id = option('id');
	if (theme && !(THEMES as readonly string[]).includes(theme)) {
		throw new Error(`Unknown theme "${theme}". Themes: ${THEMES.join(', ')}`);
	}
	if (theme) entries = entries.filter((e) => e.theme === theme);
	if (id) entries = entries.filter((e) => e.id === id);
	if (entries.length === 0) throw new Error('No entry matches --theme / --id.');
	const fullRun = !theme && !id;

	const { list: exceptions, warnings } = loadExceptions(allIds, fullRun);

	console.log(`Checking ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} against fr.wiktionary.org${offline ? ' (offline: cache only)' : ''}`);

	// The checks ask for pages while they run (lemma → forms → …): run them, fetch what is missing, repeat.
	let results: FieldResult[] = [];
	let ctx: Context = { store, unsupported: new Map() };
	for (let round = 1; round <= MAX_ROUNDS; round++) {
		wanted.clear();
		ctx = { store, unsupported: new Map() };
		results = entries.flatMap((e) => checkEntry(e, ctx));
		if (wanted.size === 0 || offline) break;
		if (round === MAX_ROUNDS) {
			console.warn(`Stopped after ${MAX_ROUNDS} rounds; ${wanted.size} pages are still missing. Run again to continue.`);
			break;
		}
		await fetchPages([...wanted]);
	}

	const applied = applyExceptions(results, exceptions);
	results = applied.results;
	const unused = fullRun ? applied.unused : [];

	const count = (s: FieldResult['status']) => results.filter((r) => r.status === s).length;
	const check = results.filter((r) => r.status === 'check');
	const unverified = results.filter((r) => r.status === 'unverified');

	console.log('');
	if (check.length) {
		console.log(`CHECK THIS (${check.length}): Wiktionnaire disagrees`);
		for (const r of check) console.log(`  ${describe(r)}`);
		console.log('');
	}
	if (unverified.length) {
		console.log(`COULD NOT VERIFY (${unverified.length})`);
		const shown = verbose ? unverified : unverified.slice(0, MAX_UNVERIFIED_LINES);
		for (const r of shown) console.log(`  ${describe(r)}`);
		if (shown.length < unverified.length) {
			console.log(`  … ${unverified.length - shown.length} more (all of them are in the report, or use --verbose)`);
		}
		console.log('');
	}
	if (verbose) {
		for (const r of results.filter((x) => x.status === 'ok')) console.log(`  ok  ${describe(r)}`);
		console.log('');
	}
	if (ctx.unsupported.size) {
		const names = [...ctx.unsupported.keys()].sort().map((n) => `{{${n}}}`);
		console.log(`Inflection templates not understood: ${names.join(', ')}`);
		console.log('');
	}
	for (const w of warnings) console.warn(`warning: ${w}`);
	for (const ex of unused) console.warn(`warning: unused exception ${ex.id} · ${ex.field} ${quote(ex.value)}`);

	console.log(
		`Summary: ${count('ok')} ok · ${count('check')} check this · ${count('unverified')} could not verify · ${count('accepted')} accepted`
	);
	mkdirSync('.cache', { recursive: true });
	writeFileSync(REPORT_FILE, buildReport(results, { entries: entries.length, unused, unsupported: ctx.unsupported, warnings }), 'utf8');
	console.log(`Full report: ${REPORT_FILE}`);
}

main().catch((err) => {
	console.error(`Error: ${(err as Error).message}`);
	process.exit(1);
});
