import { deepStrictEqual } from 'node:assert';
import { present, passeCompose, futurProche } from '../src/lib/conjugation';
import { readFileSync } from 'node:fs';
import { entrySchema } from '../src/lib/schema/vocab';
import { creditSchema, toolSchema } from '../src/lib/schema/credits';

const base = JSON.parse(readFileSync('content/vocab/animals.json', 'utf8')).entries[0];
const phraseBase = JSON.parse(readFileSync('content/vocab/clothing.json', 'utf8')).entries
	.find((entry: { id: string }) => entry.id === 'lunettes-de-soleil');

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
	['noun with feminine (chat)', base, true],
	['fixed phrase (à bientôt)', fixed, true],
	['nounPhrase plural (lunettes)', phraseBase, true],
	['id with accent', { ...base, id: 'élève' }, false],
	['theme not in the list', { ...base, theme: 'unknown-theme' }, false],
	['invalid status', { ...base, status: 'done' }, false],
	['no images', { ...base, images: [] }, false],
	['no examples', { ...base, examples: [] }, false],
	['extra field (strict)', { ...base, ipa: '/ʃa/' }, false],
	['noun without article', { ...base, article: undefined }, false],
	['mf without articles', { ...base, gender: 'mf', article: undefined, feminine: undefined }, false],
	['feminine on a feminine noun', { ...base, gender: 'f', article: 'la' }, false],
	['article singular "les"', { ...base, article: 'les' }, false],
	['plural nounPhrase with plural field', { ...phraseBase, grammar: { ...phraseBase.grammar, plural: 'x' } }, false],
	['singular nounPhrase without plural', { ...phraseBase, grammar: { kind: 'nounPhrase', gender: 'f', number: 'singular', article: 'la' } }, false],
	['fixed with gender', { ...fixed, grammar: { kind: 'fixed', gender: 'm' } }, false],
	['type desconocido', { ...base, type: 'adverb' }, false]
];

const creditCases: [string, unknown, boolean][] = [
	['empty stock credit in draft', { status: 'draft', origin: 'stock' }, true],
	['complete reviewed stock credit', stockOk, true],
	['reviewed stock without author', { ...stockOk, author: undefined }, false],
	['reviewed stock without hasPeople', { ...stockOk, hasPeople: undefined }, false],
	['reviewed stock without hasBrands', { ...stockOk, hasBrands: undefined }, false],
	['stock with unknown source', { ...stockOk, source: 'flickr' }, false],
	['stock with invalid url', { ...stockOk, url: 'no-es-una-url' }, false],
	['stock with extra field (license)', { ...stockOk, license: 'CC0' }, false],
	['ai credit in draft', { status: 'draft', origin: 'ai' }, true],
	['complete reviewed ai credit', aiOk, true],
	['reviewed ai with a prompt summary', { ...aiOk, prompt: undefined, promptSummary: 'A coffee cup on a wooden table' }, true],
	['reviewed ai without a prompt or summary', { ...aiOk, prompt: undefined }, false],
	['ai with invalid date', { ...aiOk, date: '8/11/2026' }, false],
	['origin desconocido', { status: 'draft', origin: 'scan' }, false]
];

const toolBase = JSON.parse(readFileSync('content/credits/tools.json', 'utf8')).tools[0];
const toolCases: [string, unknown, boolean][] = [
	['tool from tools.json', toolBase, true],
	['tool without plan', { ...toolBase, plan: undefined }, false],
	['tool without terms URLs', { ...toolBase, termsUrls: [] }, false],
	['tool with unknown kind', { ...toolBase, kind: 'video' }, false]
];

type Check = { safeParse: (v: unknown) => { success: boolean } };
const all: [string, Check, unknown, boolean][] = [
	...cases.map(([n, v, p]): [string, Check, unknown, boolean] => [n, entrySchema, v, p]),
	...creditCases.map(([n, v, p]): [string, Check, unknown, boolean] => [`credits: ${n}`, creditSchema, v, p]),
	...toolCases.map(([n, v, p]): [string, Check, unknown, boolean] => [`tools: ${n}`, toolSchema, v, p])
];

const actions = JSON.parse(readFileSync('content/vocab/actions.json', 'utf8')).entries;
for (const [id, ...expected] of [
	['avoir-besoin-de', 'ai besoin de', 'ai eu besoin de', 'vais avoir besoin de'],
	['faire-du-velo', 'fais du vélo', 'ai fait du vélo', 'vais faire du vélo'],
	['se-souvenir-de', 'me souviens de', 'me suis souvenu(e) de', 'vais me souvenir de'],
	['se-lever', 'me lève', 'me suis levé(e)', 'vais me lever']
]) {
	const verb = entrySchema.parse(actions.find((e: { id: string }) => e.id === id));
	if (verb.type !== 'verb') throw new Error(id);
	deepStrictEqual([present, passeCompose, futurProche].map(fn => fn(verb)[0].form), expected, id);
}

let bad = 0;
for (const [name, schema, value, shouldPass] of all) {
	const ok = schema.safeParse(value).success;
	const pass = ok === shouldPass;
	if (!pass) bad++;
	console.log(`${pass ? '✓' : '✗'} ${name} → ${ok ? 'valid' : 'invalid'}`);
}
process.exit(bad ? 1 : 0);
