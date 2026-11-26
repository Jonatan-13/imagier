/**
 * Tests of the Wiktionnaire check (`npm run test:wiktionary`). No network.
 *
 * The wikitext below is INVENTED, written from the template documentation (not copied from Wiktionnaire):
 * it tests our reading of the format, not the real pages. When the first real run shows how real pages look,
 * add cases here with the same shapes.
 */
import assert from 'node:assert/strict';
import { entrySchema, type Entry } from '../src/lib/schema/vocab';
import { applyExceptions, checkEntry, type Context, type FieldResult, type PageRecord } from './wiktionary-check';
import * as P from './wiktionary-parse';

let failed = 0;
function test(name: string, fn: () => void) {
	try {
		fn();
		console.log(`✓ ${name}`);
	} catch (err) {
		failed++;
		console.error(`✗ ${name}\n    ${(err as Error).message.split('\n').join('\n    ')}`);
	}
}

/* ---------- Fixtures ---------- */

const french = (...body: string[]) => ['== {{langue|fr}} ==', ...body].join('\n');
const nounPage = (...lines: string[]) => french('=== {{S|nom|fr}} ===', ...lines);
const formPage = (...defs: string[]) => french('=== {{S|nom|fr|flexion}} ===', ...defs.map((d) => `# ${d}`));

const CHEVAL = [
	'== {{langue|fr}} ==',
	'=== {{S|étymologie}} ===',
	': (invented text)',
	'=== {{S|nom|fr}} ===',
	'{{fr-rég|ʃə.val|p=chevaux}}',
	"'''cheval''' {{pron|ʃə.val|fr}} {{m}}",
	'# Animal.',
	'#* {{exemple|Un cheval.}}',
	'=== {{S|traductions}} ===',
	'== {{langue|en}} ==',
	'=== {{S|nom|en}} ===',
	"'''cheval''' {{f}}"
].join('\n');

/** A store with the given pages: a string is the French text, null a page without French, 'missing' no page. */
function storeOf(pages: Record<string, string | null | 'missing'>) {
	return {
		get(title: string): PageRecord | undefined {
			const p = pages[title];
			if (p === undefined) return undefined;
			if (p === 'missing') return { exists: false, text: null };
			return { exists: true, text: p };
		}
	};
}
const ctxOf = (pages: Record<string, string | null | 'missing'>): Context => ({ store: storeOf(pages), unsupported: new Map() });

const common = {
	level: 'a1',
	theme: 'animals',
	status: 'draft',
	translations: { es: 'x', en: 'x' },
	definitions: { fr: 'x', es: 'x', en: 'x' },
	images: [{ alt: { es: 'x', en: 'x' } }],
	examples: [{ fr: 'x', es: 'x', en: 'x', source: 'ai', status: 'draft' }]
};
const noun = (o: object = {}): Entry =>
	entrySchema.parse({ ...common, type: 'noun', id: 'cheval', word: 'cheval', gender: 'm', article: 'le', plural: 'chevaux', ...o });
const adjective = (o: object = {}): Entry =>
	entrySchema.parse({
		...common,
		type: 'adjective',
		id: 'heureux',
		word: 'heureux',
		forms: { m: 'heureux', f: 'heureuse', mp: 'heureux', fp: 'heureuses' },
		...o
	});
const verb = (o: object = {}): Entry =>
	entrySchema.parse({
		...common,
		type: 'verb',
		id: 'manger',
		word: 'manger',
		group: 1,
		auxiliary: 'avoir',
		participle: 'mangé',
		present: { je: 'mange', tu: 'manges', il: 'mange', nous: 'mangeons', vous: 'mangez', ils: 'mangent' },
		...o
	});

const field = (results: FieldResult[], name: string) => {
	const r = results.find((x) => x.field === name);
	assert.ok(r, `no result for ${name}; got ${results.map((x) => x.field).join(', ')}`);
	return r;
};

/* ---------- Reading wikitext ---------- */

test('extractFrench cuts at the next language and returns null without French', () => {
	const fr = P.extractFrench(CHEVAL);
	assert.ok(fr?.includes('chevaux'));
	assert.ok(!fr?.includes('{{S|nom|en}}'));
	assert.equal(P.extractFrench("== {{langue|en}} ==\n'''x'''"), null);
});

test('posSections gives kind and flexion flag', () => {
	const sections = P.posSections(
		french('=== {{S|nom|fr}} ===', 'a', '=== {{S|verbe|fr|flexion}} ===', 'b', '=== {{S|adjectif|fr|num=2}} ===', 'c')
	);
	assert.deepEqual(
		sections.map((s) => [s.kind, s.flexion, s.body.trim()]),
		[
			['nom', false, 'a'],
			['verbe', true, 'b'],
			['adjectif', false, 'c']
		]
	);
});

test('parseTemplates handles nested templates, links and named parameters', () => {
	const [t, u] = P.parseTemplates('x {{fr-rég|ʃa|s=[[chat|le chat]]|p={{lien|chats|fr}}}} y {{m}}');
	assert.equal(t.name, 'fr-rég');
	assert.deepEqual(t.args, ['ʃa']);
	assert.equal(t.named.s, '[[chat|le chat]]');
	assert.equal(t.named.p, '{{lien|chats|fr}}');
	assert.equal(u.name, 'm');
});

test('analyzePos reads gender templates and feminine equivalents', () => {
	const info = (...lines: string[]) => P.analyzePos(P.posSections(nounPage(...lines))[0]);
	assert.deepEqual([...info("'''cheval''' {{pron|a|fr}} {{m}}").genders], ['m']);
	assert.deepEqual([...info("'''vache''' {{f}}").genders], ['f']);
	assert.equal(info("'''élève''' {{mf}}").common, true);
	assert.equal(info("'''chose''' {{mf?}}").genders.size, 0);
	assert.deepEqual(info("'''chat''' {{m}} {{équiv-pour|une femelle|chatte}}").feminineEquivalents, ['chatte']);
});

test('compareGender', () => {
	const m = { genders: new Set<'m' | 'f'>(['m']), common: false };
	const both = { genders: new Set<'m' | 'f'>(), common: true };
	assert.equal(P.compareGender('m', [m]).verdict, 'ok');
	assert.equal(P.compareGender('f', [m]).verdict, 'different');
	assert.equal(P.compareGender('mf', [both]).verdict, 'ok');
	assert.equal(P.compareGender('mf', [m]).verdict, 'different');
	assert.equal(P.compareGender('m', [{ genders: new Set(), common: false }]).verdict, 'unknown');
});

/* ---------- Forms from templates ---------- */

test('expectedNounPlurals', () => {
	const t = (s: string) => P.parseTemplates(s);
	assert.deepEqual(P.expectedNounPlurals('chat', t('{{fr-rég|ʃa}}')), ['chats']);
	assert.deepEqual(P.expectedNounPlurals('cheval', t('{{fr-rég|ʃə.val|p=chevaux}}')), ['chevaux']);
	assert.deepEqual(P.expectedNounPlurals('souris', t('{{fr-inv|su.ʁi}}')), ['souris']);
	assert.equal(P.expectedNounPlurals('x', t('{{fr-autre|a}}')), null);
});

test('expectedAdjectiveForms', () => {
	const f = (title: string, tpl: string) => P.expectedAdjectiveForms(title, P.parseTemplates(tpl));
	assert.deepEqual(f('grand', '{{fr-accord-rég|ɡʁɑ̃}}'), { fs: ['grande'], mp: ['grands'], fp: ['grandes'] });
	assert.deepEqual(f('heureux', '{{fr-accord-eux|ø}}'), { fs: ['heureuse'], mp: ['heureux'], fp: ['heureuses'] });
	assert.deepEqual(f('beau', '{{fr-accord-eau|b}}'), { fs: ['belle'], mp: ['beaux'], fp: ['belles'] });
	assert.deepEqual(f('local', '{{fr-accord-al|lɔk}}'), { fs: ['locale'], mp: ['locaux'], fp: ['locales'] });
	assert.deepEqual(f('premier', '{{fr-accord-er|pʁəm}}'), { fs: ['première'], mp: ['premiers'], fp: ['premières'] });
	assert.deepEqual(f('rouge', '{{fr-accord-mf|ʁuʒ}}'), { fs: ['rouge'], mp: ['rouges'], fp: ['rouges'] });
	assert.deepEqual(f('x', '{{fr-accord-mixte|ms=x|fs=y|mp=z|fp=w}}'), { fs: ['y'], mp: ['z'], fp: ['w'] });
	assert.equal(f('x', '{{fr-accord-mixte|ms=x|fs=y}}'), null); // forms not all given
	assert.equal(f('grand', '{{fr-accord-eux|a}}'), null); // title does not end in -eux
	assert.equal(f('x', '{{fr-accord-autre}}'), null);
});

/* ---------- Pages of forms ---------- */

test('checkFlexion tells plural, feminine and masculine plural apart', () => {
	const pageFp = formPage("''Féminin pluriel de'' [[beau]].");
	assert.equal(P.checkFlexion(pageFp, 'beau', { kind: 'fp' }), 'confirmed');
	assert.equal(P.checkFlexion(pageFp, 'beau', { kind: 'fs' }), 'mentions');
	assert.equal(P.checkFlexion(pageFp, 'beau', { kind: 'mp' }), 'mentions');
	assert.equal(P.checkFlexion(formPage("''Féminin singulier de'' [[beau]]."), 'beau', { kind: 'fs' }), 'confirmed');
	assert.equal(P.checkFlexion(formPage("''Masculin pluriel de'' [[beau]]."), 'beau', { kind: 'mp' }), 'confirmed');
	assert.equal(P.checkFlexion(formPage("''Pluriel de'' [[cheval]]."), 'cheval', { kind: 'plural' }), 'confirmed');
});

test('checkFlexion: links with display text and {{lien}} count as mentions; other lemmas are unrelated', () => {
	assert.equal(P.checkFlexion(formPage("''Pluriel de'' [[cheval|le cheval]]."), 'cheval', { kind: 'plural' }), 'confirmed');
	assert.equal(P.checkFlexion(formPage("''Pluriel de'' {{lien|cheval|fr}}."), 'cheval', { kind: 'plural' }), 'confirmed');
	assert.equal(P.checkFlexion(formPage("''Pluriel de'' [[canal]]."), 'cheval', { kind: 'plural' }), 'unrelated');
});

test('checkFlexion: participle and present of verbs', () => {
	const mange = formPage(
		"''Première personne du singulier de l’indicatif présent de'' [[manger]].",
		"''Troisième personne du singulier de l’indicatif présent de'' [[manger]]."
	);
	assert.equal(P.checkFlexion(mange, 'manger', { kind: 'present', person: 'je' }), 'confirmed');
	assert.equal(P.checkFlexion(mange, 'manger', { kind: 'present', person: 'il' }), 'confirmed');
	assert.equal(P.checkFlexion(mange, 'manger', { kind: 'present', person: 'tu' }), 'mentions');
	const subj = formPage("''Première personne du singulier du subjonctif présent de'' [[manger]].");
	assert.equal(P.checkFlexion(subj, 'manger', { kind: 'present', person: 'je' }), 'mentions');
	assert.equal(P.checkFlexion(formPage("''Participe passé masculin singulier de'' [[manger]]."), 'manger', { kind: 'participle' }), 'confirmed');
	const byParam = french('=== {{S|verbe|fr|flexion}} ===', '{{fr-verbe-flexion|grp=1|inf=manger|ind.p.2s=oui}}');
	assert.equal(P.checkFlexion(byParam, 'manger', { kind: 'present', person: 'tu' }), 'confirmed');
	assert.equal(P.checkFlexion(byParam, 'manger', { kind: 'present', person: 'je' }), 'mentions');
});

test('detectAuxiliary reads the first person of the passé composé', () => {
	assert.equal(P.detectAuxiliary('je suis allé'), 'être');
	assert.equal(P.detectAuxiliary("j'ai parlé"), 'avoir');
	assert.equal(P.detectAuxiliary('j’ai parlé'), 'avoir');
	assert.equal(P.detectAuxiliary('something else'), null);
});

test('passeComposeFirstPerson reads the expanded conjugation table (as the API returns it)', () => {
	const row = (pronoun: string, participle: string) =>
		[
			'|-valign="top" align="left" ',
			`|width="30%" align="right" style="white-space:nowrap"|${pronoun}&nbsp;`,
			`|width="20%"|${participle}&nbsp;`,
			'|width="50%" align="center"|[[Annexe:x|pron]]<nowiki />',
			''
		].join('\n');
	const head = (label: string) => `${label}<nowiki />\n`;
	const aller = head('Infinitif Passé<nowiki /> ... Passé composé') + row('je <nowiki />suis', 'allé') + row('tu<nowiki> </nowiki>es', 'allé');
	const parler = head('Passé composé') + row('j’ai', 'parlé') + row('tu<nowiki> </nowiki>as', 'parlé');
	assert.equal(P.passeComposeFirstPerson(aller), 'je suis allé');
	assert.equal(P.passeComposeFirstPerson(parler), "j'ai parlé");
	assert.equal(P.passeComposeFirstPerson('[[:Conjugaison:français/xyz]]'), null);
	assert.equal(P.passeComposeFirstPerson('Passé composé but no table'), null);
});

test('templates seen on real pages: fr-rég-x, fr-rég-al, fr-accord-mf (noun), fr-accord-cons', () => {
	const t = (name: string, ...rest: string[]) => P.parseTemplates(`{{${[name, ...rest].join('|')}}}`);
	assert.deepEqual(P.expectedNounPlurals('oiseau', t('fr-rég-x', 'wa.zo', 's=oiseau')), ['oiseaux']);
	assert.deepEqual(P.expectedNounPlurals('hôpital', t('fr-rég-al', 'hôpit', 'préfpron={{h muet}}', 'o.pi.t')), ['hôpitaux']);
	assert.deepEqual(P.expectedNounPlurals('cheval', t('fr-accord-mf', 's=cheval', 'p=chevaux', 'ps=ʃə.val')), ['chevaux']);
	assert.deepEqual(P.expectedAdjectiveForms('grand', t('fr-accord-cons', 'ɡʁɑ̃', 'd')), { fs: ['grande'], mp: ['grands'], fp: ['grandes'] });
});

/* ---------- Whole entries ---------- */

test('noun: everything agrees', () => {
	const results = checkEntry(noun(), ctxOf({ cheval: CHEVAL }));
	assert.deepEqual(results.map((r) => [r.field, r.status]), [['gender', 'ok'], ['plural', 'ok']]);
});

test('noun: wrong plural is "check" and says what the template gives', () => {
	const r = field(checkEntry(noun({ plural: 'chevals' }), ctxOf({ cheval: CHEVAL, chevals: 'missing' })), 'plural');
	assert.equal(r.status, 'check');
	assert.equal(r.wiktionary, 'chevaux');
});

test('noun: wrong gender is "check"', () => {
	const r = field(checkEntry(noun({ gender: 'f', article: 'la' }), ctxOf({ cheval: CHEVAL })), 'gender');
	assert.equal(r.status, 'check');
	assert.equal(r.wiktionary, 'm');
});

test('noun: no page for the word → everything "could not verify"', () => {
	const results = checkEntry(noun(), ctxOf({ cheval: 'missing' }));
	assert.ok(results.length > 0 && results.every((r) => r.status === 'unverified'));
});

test('noun: page not loaded yet → "could not verify" (the CLI fetches it and runs again)', () => {
	const results = checkEntry(noun(), ctxOf({}));
	assert.ok(results.every((r) => r.status === 'unverified' && r.message.includes('not loaded')));
});

test('noun with a template we do not understand: falls back to the page of the plural and reports the template', () => {
	const lemma = nounPage('{{fr-autre|ʃə.val}}', "'''cheval''' {{m}}");
	const ctx = ctxOf({ cheval: lemma, chevaux: formPage("''Pluriel de'' [[cheval]].") });
	assert.equal(field(checkEntry(noun(), ctx), 'plural').status, 'ok');
	assert.deepEqual([...ctx.unsupported.keys()], ['fr-autre']);
	const missing = ctxOf({ cheval: lemma, chevaux: 'missing' });
	assert.equal(field(checkEntry(noun(), missing), 'plural').status, 'check');
});

test('noun: invariable plural (souris) through fr-inv; same word without template is "could not verify"', () => {
	const e = noun({ id: 'souris', word: 'souris', gender: 'f', article: 'la', plural: 'souris' });
	const withTemplate = nounPage('{{fr-inv|su.ʁi}}', "'''souris''' {{f}}");
	assert.equal(field(checkEntry(e, ctxOf({ souris: withTemplate })), 'plural').status, 'ok');
	const without = nounPage("'''souris''' {{f}}");
	assert.equal(field(checkEntry(e, ctxOf({ souris: without })), 'plural').status, 'unverified');
});

test('noun with feminine: listed equivalent, wrong one, and the plural of the feminine', () => {
	const chat = noun({
		id: 'chat',
		word: 'chat',
		plural: 'chats',
		feminine: { word: 'chatte', article: 'la', plural: 'chattes' }
	});
	const lemma = nounPage('{{fr-rég|ʃa}}', "'''chat''' {{m}} {{équiv-pour|une femelle|chatte}}");
	const chatte = nounPage('{{fr-rég|ʃat}}', "'''chatte''' {{f}}");
	const ok = checkEntry(chat, ctxOf({ chat: lemma, chatte }));
	assert.deepEqual(ok.map((r) => [r.field, r.status]), [
		['gender', 'ok'],
		['plural', 'ok'],
		['feminine.word', 'ok'],
		['feminine.plural', 'ok']
	]);
	const wrong = noun({
		id: 'chat',
		word: 'chat',
		plural: 'chats',
		feminine: { word: 'chate', article: 'la', plural: 'chates' }
	});
	const r = field(checkEntry(wrong, ctxOf({ chat: lemma, chate: 'missing' })), 'feminine.word');
	assert.equal(r.status, 'check');
	assert.equal(r.wiktionary, 'chatte');
});

test('common-gender noun (mf)', () => {
	const e = noun({ id: 'eleve', word: 'élève', gender: 'mf', article: undefined, articles: ["l'", "l'"], plural: 'élèves' });
	const ok = nounPage('{{fr-rég|e.lɛv}}', "'''élève''' {{mf}}");
	assert.equal(field(checkEntry(e, ctxOf({ élève: ok })), 'gender').status, 'ok');
	const onlyM = nounPage('{{fr-rég|e.lɛv}}', "'''élève''' {{m}}");
	assert.equal(field(checkEntry(e, ctxOf({ élève: onlyM })), 'gender').status, 'check');
});

test('adjective: forms from the template, and a wrong form', () => {
	const lemma = french('=== {{S|adjectif|fr}} ===', '{{fr-accord-eux|ø}}', "'''heureux''' {{pron|ø|fr}}");
	const ok = checkEntry(adjective(), ctxOf({ heureux: lemma }));
	assert.deepEqual(ok.map((r) => [r.field, r.status]), [['forms.f', 'ok'], ['forms.mp', 'ok'], ['forms.fp', 'ok']]);
	const wrong = adjective({ forms: { m: 'heureux', f: 'heureuxe', mp: 'heureux', fp: 'heureuses' } });
	const r = field(checkEntry(wrong, ctxOf({ heureux: lemma, heureuxe: 'missing' })), 'forms.f');
	assert.equal(r.status, 'check');
	assert.equal(r.wiktionary, 'heureuse');
});

test('verb: participle, present and auxiliary', () => {
	const pages: Record<string, string> = {
		manger: french('=== {{S|verbe|fr}} ===', "'''manger''' {{pron|mɑ̃.ʒe|fr}}"),
		'Conjugaison:français/manger': "j'ai mangé",
		mangé: formPage("''Participe passé masculin singulier de'' [[manger]]."),
		mange: formPage(
			"''Première personne du singulier de l’indicatif présent de'' [[manger]].",
			"''Troisième personne du singulier de l’indicatif présent de'' [[manger]]."
		),
		manges: formPage("''Deuxième personne du singulier de l’indicatif présent de'' [[manger]]."),
		mangeons: formPage("''Première personne du pluriel de l’indicatif présent de'' [[manger]]."),
		mangez: formPage("''Deuxième personne du pluriel de l’indicatif présent de'' [[manger]]."),
		mangent: formPage("''Troisième personne du pluriel de l’indicatif présent de'' [[manger]].")
	};
	const results = checkEntry(verb(), ctxOf(pages));
	assert.equal(results.length, 8);
	assert.ok(results.every((r) => r.status === 'ok'), results.map((r) => `${r.field}:${r.status}`).join(' '));
	// a wrong form (mangeons → mangons): the page for it does not exist
	const wrong = verb({ present: { je: 'mange', tu: 'manges', il: 'mange', nous: 'mangons', vous: 'mangez', ils: 'mangent' } });
	assert.equal(field(checkEntry(wrong, ctxOf({ ...pages, mangons: 'missing' })), 'present.nous').status, 'check');
});

test('verb: auxiliary from the passé composé; unreadable page is "could not verify"', () => {
	const pages = { aller: french('=== {{S|verbe|fr}} ==='), 'Conjugaison:français/aller': 'je suis allé' };
	const aller = (o: object) => verb({ id: 'aller', word: 'aller', participle: 'allé', ...o });
	assert.equal(field(checkEntry(aller({ auxiliary: 'être' }), ctxOf(pages)), 'auxiliary').status, 'ok');
	assert.equal(field(checkEntry(aller({ auxiliary: 'avoir' }), ctxOf(pages)), 'auxiliary').status, 'check');
	const unreadable = { aller: pages.aller, 'Conjugaison:français/aller': null };
	assert.equal(field(checkEntry(aller({ auxiliary: 'être' }), ctxOf(unreadable)), 'auxiliary').status, 'unverified');
});

test('noun phrase: only gender and plural of noun phrases; fixed phrases have nothing to check', () => {
	const phrase = (grammar: object, word = 'lunettes de soleil'): Entry =>
		entrySchema.parse({ ...common, type: 'phrase', id: 'lunettes-de-soleil', word, grammar });
	const page = french('=== {{S|locution nominale|fr}} ===', "'''lunettes de soleil''' {{f}}");
	const plural = phrase({ kind: 'nounPhrase', gender: 'f', number: 'plural', article: 'les' });
	assert.deepEqual(checkEntry(plural, ctxOf({ 'lunettes de soleil': page })).map((r) => [r.field, r.status]), [['grammar.gender', 'ok']]);
	const noPage = checkEntry(plural, ctxOf({ 'lunettes de soleil': 'missing' }));
	assert.ok(noPage.every((r) => r.status === 'unverified'));
	assert.deepEqual(checkEntry(phrase({ kind: 'fixed' }, 'il pleut'), ctxOf({})), []);
});

/* ---------- Exceptions ---------- */

test('applyExceptions accepts only when the entry still has the same value', () => {
	const base = { id: 'cheval', word: 'cheval', type: 'noun' as const, entryValue: 'chevals', message: 'm' };
	const results: FieldResult[] = [
		{ ...base, field: 'plural', status: 'check' },
		{ ...base, field: 'gender', entryValue: 'm', status: 'ok' }
	];
	const applied = applyExceptions(results, [{ id: 'cheval', field: 'plural', value: 'chevals', note: 'on purpose' }]);
	assert.equal(applied.results[0].status, 'accepted');
	assert.equal(applied.results[0].acceptedNote, 'on purpose');
	assert.equal(applied.results[1].status, 'ok');
	assert.equal(applied.unused.length, 0);

	const stale = applyExceptions(results, [{ id: 'cheval', field: 'plural', value: 'chevaux', note: 'old' }]);
	assert.equal(stale.results[0].status, 'check');
	assert.equal(stale.unused.length, 1);
});

if (failed) {
	console.error(`\n${failed} test${failed === 1 ? '' : 's'} failed`);
	process.exit(1);
}
console.log('\nAll Wiktionnaire tests passed');
