import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { vocabFileSchema, THEMES } from '../src/lib/schema/vocab';
import { expectedAssets } from '../src/lib/schema/paths';

const checkAssets = process.argv.includes('--assets');
const dir = 'content/vocab';
const seen = new Map<string, string>();
let errors = 0;
let total = 0;

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
	const raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
	const parsed = vocabFileSchema.safeParse(raw);
	if (!parsed.success) {
		errors++;
		console.error(`✗ ${file}`);
		for (const issue of parsed.error.issues) {
			console.error(`    ${issue.path.join('.')}: ${issue.message}`);
		}
		continue;
	}
	const data = parsed.data;
	if (data.theme !== basename(file, '.json')) {
		errors++;
		console.error(`✗ ${file}: theme "${data.theme}" no coincide con el nombre del archivo`);
	}
	for (const e of data.entries) {
		total++;
		if (e.theme !== data.theme) {
			errors++;
			console.error(`✗ ${file}: "${e.id}" tiene theme "${e.theme}" pero está en el archivo de "${data.theme}"`);
		}
		const prev = seen.get(e.id);
		if (prev) {
			errors++;
			console.error(`✗ id repetido "${e.id}" (${prev} y ${file})`);
		}
		seen.set(e.id, file);
		if (checkAssets) {
			for (const a of expectedAssets(e)) {
				if (!existsSync(join('static', a))) {
					errors++;
					console.error(`✗ ${file}: falta static/${a}`);
				}
			}
		}
	}
	console.log(`✓ ${file} (${data.entries.length} entradas)`);
}

// Textos de la interfaz: es.json y en.json deben tener exactamente las mismas claves,
// y debe existir un nombre visible para cada tema.
const ui = {
	es: JSON.parse(readFileSync('content/ui/es.json', 'utf8')) as Record<string, string>,
	en: JSON.parse(readFileSync('content/ui/en.json', 'utf8')) as Record<string, string>
};
for (const [from, to] of [['es', 'en'], ['en', 'es']] as const) {
	for (const key of Object.keys(ui[from])) {
		if (!(key in ui[to])) {
			errors++;
			console.error(`✗ content/ui/${to}.json: falta la clave "${key}"`);
		}
	}
}
for (const theme of THEMES) {
	for (const lang of ['es', 'en'] as const) {
		if (!ui[lang][`theme.${theme}`]) {
			errors++;
			console.error(`✗ content/ui/${lang}.json: falta "theme.${theme}"`);
		}
	}
}
console.log(`✓ content/ui (${Object.keys(ui.es).length} textos)`);

console.log(errors ? `\n${errors} error(es)` : `\nTodo correcto: ${total} entradas.`);
process.exit(errors ? 1 : 0);
