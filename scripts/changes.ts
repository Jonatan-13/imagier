/**
 * Shows which words were added, modified or removed in content/vocab/, using git.
 *
 *   npm run changes                      what changed since the last commit (HEAD)
 *   npm run changes -- <ref>             from <ref> (commit, branch or tag) to your working folder
 *   npm run changes -- <ref1> <ref2>     between two commits
 *
 * Example refs: HEAD~3, main, a1b2c3d. To list commits: git log --oneline
 * Changes nothing: read-only.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const DIR = 'content/vocab';

interface Item {
	theme: string;
	entry: Record<string, unknown>;
}
type Snapshot = Map<string, Item>; // id → entrada

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

function git(args: string[]): string {
	try {
		return execFileSync('git', args, {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'pipe'],
			maxBuffer: 64 * 1024 * 1024
		});
	} catch (err) {
		const e = err as { stderr?: string; message: string };
		throw new Error((e.stderr || e.message).trim().split('\n')[0]);
	}
}

function addFile(name: string, json: string, snapshot: Snapshot) {
	const data = JSON.parse(json) as { theme?: string; entries?: Record<string, unknown>[] };
	const theme = data.theme ?? basename(name, '.json');
	for (const entry of data.entries ?? []) snapshot.set(String(entry.id), { theme, entry });
}

function fromWorkingTree(): Snapshot {
	const snapshot: Snapshot = new Map();
	if (!existsSync(DIR)) return snapshot;
	for (const file of readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
		addFile(file, readFileSync(join(DIR, file), 'utf8'), snapshot);
	}
	return snapshot;
}

function fromRef(ref: string): Snapshot {
	try {
		git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
	} catch {
		throw new Error(
			`No se encontró la referencia "${ref}" (¿estás en el repositorio y ya hay commits?). Mira los disponibles con: git log --oneline`
		);
	}
	const snapshot: Snapshot = new Map();
	const files = git(['ls-tree', '--name-only', ref, `${DIR}/`])
		.split('\n')
		.map((f) => f.trim())
		.filter((f) => f.endsWith('.json'));
	for (const file of files) addFile(file, git(['show', `${ref}:${file}`]), snapshot);
	return snapshot;
}

/** Paths of the fields that changed, for example ["plural", "examples[1].fr"]. */
function diffPaths(a: unknown, b: unknown, path = ''): string[] {
	if (JSON.stringify(a) === JSON.stringify(b)) return [];
	if (Array.isArray(a) && Array.isArray(b)) {
		const out: string[] = [];
		for (let i = 0; i < Math.max(a.length, b.length); i++) {
			const p = `${path}[${i}]`;
			if (i >= a.length) out.push(`${p} (nuevo)`);
			else if (i >= b.length) out.push(`${p} (eliminado)`);
			else out.push(...diffPaths(a[i], b[i], p));
		}
		return out;
	}
	if (isObject(a) && isObject(b)) {
		const out: string[] = [];
		for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
			out.push(...diffPaths(a[key], b[key], path ? `${path}.${key}` : key));
		}
		return out;
	}
	return [path];
}

/* ---------- Program ---------- */

const refs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [from = 'HEAD', to] = refs;

let before: Snapshot;
let after: Snapshot;
try {
	before = fromRef(from);
	after = to ? fromRef(to) : fromWorkingTree();
} catch (err) {
	console.error(`✗ ${(err as Error).message}`);
	process.exit(1);
}

const label = (id: string, item: Item) => `${item.theme}/${id}${item.entry.word ? ` (${item.entry.word})` : ''}`;
const byLabel = (a: string, b: string) => a.localeCompare(b);

const added = [...after].filter(([id]) => !before.has(id)).map(([id, it]) => label(id, it));
const removed = [...before].filter(([id]) => !after.has(id)).map(([id, it]) => label(id, it));
const modified: string[] = [];
for (const [id, now] of after) {
	const prev = before.get(id);
	if (!prev) continue;
	const fields = diffPaths(prev.entry, now.entry);
	if (fields.length) modified.push(`${label(id, now)}: ${fields.join(', ')}`);
}

console.log(`Comparando ${from} → ${to ?? 'carpeta de trabajo'}\n`);
const section = (title: string, symbol: string, lines: string[]) => {
	if (!lines.length) return;
	console.log(`${title} (${lines.length})`);
	for (const line of lines.sort(byLabel)) console.log(`  ${symbol} ${line}`);
	console.log();
};
section('Añadidas', '+', added);
section('Modificadas', '~', modified);
section('Eliminadas', '-', removed);

if (!added.length && !modified.length && !removed.length) console.log('Sin cambios en content/vocab/.');
else console.log(`Resumen: +${added.length} añadidas, ~${modified.length} modificadas, -${removed.length} eliminadas.`);
