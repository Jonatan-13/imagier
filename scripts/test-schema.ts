import { readFileSync } from 'node:fs';
import { entrySchema } from '../src/lib/schema/vocab';

const base = JSON.parse(readFileSync('content/vocab/animals.json', 'utf8')).entries[0];
const phraseBase = JSON.parse(readFileSync('content/vocab/objects.json', 'utf8')).entries[0];

const fixed = {
	...phraseBase,
	id: 'a-bientot',
	word: 'à bientôt',
	grammar: { kind: 'fixed' }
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

let bad = 0;
for (const [name, value, shouldPass] of cases) {
	const ok = entrySchema.safeParse(value).success;
	const pass = ok === shouldPass;
	if (!pass) bad++;
	console.log(`${pass ? '✓' : '✗'} ${name} → ${ok ? 'válido' : 'inválido'}`);
}
process.exit(bad ? 1 : 0);
