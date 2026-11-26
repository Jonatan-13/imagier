import { readFileSync } from 'node:fs';
import { entrySchema } from '../src/lib/schema/vocab';
import { creditSchema, toolSchema } from '../src/lib/schema/credits';

const base = JSON.parse(readFileSync('content/vocab/animals.json', 'utf8')).entries[0];
const phraseBase = JSON.parse(readFileSync('content/vocab/objects.json', 'utf8')).entries[0];

const fixed = {
	...phraseBase,
	id: 'a-bientot',
	word: 'à bientôt',
	grammar: { kind: 'fixed' }
};

const stockOk = {
	status: 'reviewed',
	origin: 'stock',
	source: 'unsplash',
	author: 'Ana Pérez',
	url: 'https://unsplash.com/photos/abc123',
	hasPeople: false,
	hasBrands: false
};
const aiOk = {
	status: 'reviewed',
	origin: 'ai',
	toolTermsRef: 'herramienta-2026-11',
	model: 'modelo-x',
	date: '2026-11-08',
	prompt: 'Una taza de café sobre una mesa de madera',
	hasPeople: false,
	hasBrands: false
};

const cases: [string, unknown, boolean][] = [
	['sustantivo con feminine (chat)', base, true],
	['expresión fixed (à bientôt)', fixed, true],
	['nounPhrase plural (lunettes)', phraseBase, true],
	['id con tilde', { ...base, id: 'élève' }, false],
	['theme fuera de la lista', { ...base, theme: 'food' }, false],
	['status inválido', { ...base, status: 'done' }, false],
	['sin imágenes', { ...base, images: [] }, false],
	['sin ejemplos', { ...base, examples: [] }, false],
	['campo de más (strict)', { ...base, ipa: '/ʃa/' }, false],
	['sustantivo sin article', { ...base, article: undefined }, false],
	['mf sin articles', { ...base, gender: 'mf', article: undefined, feminine: undefined }, false],
	['feminine en sustantivo femenino', { ...base, gender: 'f', article: 'la' }, false],
	['article singular "les"', { ...base, article: 'les' }, false],
	['nounPhrase plural con campo plural', { ...phraseBase, grammar: { ...phraseBase.grammar, plural: 'x' } }, false],
	['nounPhrase singular sin plural', { ...phraseBase, grammar: { kind: 'nounPhrase', gender: 'f', number: 'singular', article: 'la' } }, false],
	['fixed con género', { ...fixed, grammar: { kind: 'fixed', gender: 'm' } }, false],
	['type desconocido', { ...base, type: 'adverb' }, false]
];

const creditCases: [string, unknown, boolean][] = [
	['crédito stock vacío en draft', { status: 'draft', origin: 'stock' }, true],
	['crédito stock reviewed completo', stockOk, true],
	['stock reviewed sin autor', { ...stockOk, author: undefined }, false],
	['stock reviewed sin hasPeople', { ...stockOk, hasPeople: undefined }, false],
	['stock reviewed sin hasBrands', { ...stockOk, hasBrands: undefined }, false],
	['stock con source desconocida', { ...stockOk, source: 'flickr' }, false],
	['stock con url inválida', { ...stockOk, url: 'no-es-una-url' }, false],
	['stock con campo de más (license)', { ...stockOk, license: 'CC0' }, false],
	['crédito ai en draft', { status: 'draft', origin: 'ai' }, true],
	['crédito ai reviewed completo', aiOk, true],
	['ai reviewed sin prompt', { ...aiOk, prompt: undefined }, false],
	['ai con fecha inválida', { ...aiOk, date: '8/11/2026' }, false],
	['origin desconocido', { status: 'draft', origin: 'scan' }, false]
];

const toolBase = JSON.parse(readFileSync('content/credits/tools.json', 'utf8')).tools[0];
const toolCases: [string, unknown, boolean][] = [
	['herramienta de tools.json', toolBase, true],
	['herramienta sin plan', { ...toolBase, plan: undefined }, false],
	['herramienta sin URLs de términos', { ...toolBase, termsUrls: [] }, false],
	['herramienta con kind desconocido', { ...toolBase, kind: 'video' }, false]
];

type Check = { safeParse: (v: unknown) => { success: boolean } };
const all: [string, Check, unknown, boolean][] = [
	...cases.map(([n, v, p]): [string, Check, unknown, boolean] => [n, entrySchema, v, p]),
	...creditCases.map(([n, v, p]): [string, Check, unknown, boolean] => [`créditos: ${n}`, creditSchema, v, p]),
	...toolCases.map(([n, v, p]): [string, Check, unknown, boolean] => [`tools: ${n}`, toolSchema, v, p])
];

let bad = 0;
for (const [name, schema, value, shouldPass] of all) {
	const ok = schema.safeParse(value).success;
	const pass = ok === shouldPass;
	if (!pass) bad++;
	console.log(`${pass ? '✓' : '✗'} ${name} → ${ok ? 'válido' : 'inválido'}`);
}
process.exit(bad ? 1 : 0);
