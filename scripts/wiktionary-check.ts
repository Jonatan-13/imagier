/**
 * Compares the entries of content/vocab/ with what Wiktionnaire says (pure logic: pages come in
 * through a `PageStore`, nothing is fetched here). Used by `verify-wiktionary.ts`.
 *
 * Every field ends with one of three answers:
 *   ok          Wiktionnaire agrees.
 *   check       Wiktionnaire disagrees (or has no page for the form): look at it.
 *   unverified  the check could not decide (no page, or a page shape it does not understand).
 * `accepted` is added afterwards for the fields that content/wiktionary-exceptions.json covers.
 */
import type { Entry } from '../src/lib/schema/vocab';
import type { WiktionaryException } from '../src/lib/schema/wiktionary';
import * as P from './wiktionary-parse';

export interface PageRecord {
	exists: boolean;
	/** French section of a normal page; for a `Conjugaison:` page, its first-person passé composé (`je suis allé`); null if there is none. */
	text: string | null;
	redirectedTo?: string;
}

export interface PageStore {
	/** The page, or undefined if it is not loaded (the caller will fetch it and run the checks again). */
	get(title: string): PageRecord | undefined;
}

export type Status = 'ok' | 'check' | 'unverified' | 'accepted';

export interface FieldResult {
	id: string;
	word: string;
	type: Entry['type'];
	/** Path of the field: `plural`, `feminine.word`, `forms.f`, `present.je`… */
	field: string;
	/** What the entry has. */
	entryValue: string;
	status: Status;
	message: string;
	/** What Wiktionnaire gives, when it gave something to compare. */
	wiktionary?: string;
	/** Note of the exception, when status is `accepted`. */
	acceptedNote?: string;
}

export interface Context {
	store: PageStore;
	/** `fr-*` templates found on lemma pages that this check does not understand → ids of the entries that use them. */
	unsupported: Map<string, Set<string>>;
}

type Outcome = Pick<FieldResult, 'status' | 'message' | 'wiktionary'>;
type Make = (field: string, entryValue: string, outcome: Outcome) => FieldResult;

const NOT_LOADED = 'page not loaded (not in the cache; run again without --offline)';

/** Title of the page that conjugates a verb. */
export const conjugationTitle = (verb: string) => `Conjugaison:français/${verb}`;

/* ---------- Pieces ---------- */

type Lemma = { infos: P.PosInfo[] } | { problem: string };

/** The sections of a lemma page that are of the given kinds (and not pages of inflected forms). */
function lemmaSections(
	ctx: Context,
	entry: Entry,
	title: string,
	kinds: string[],
	handled: (templateName: string) => boolean
): Lemma {
	const page = ctx.store.get(title);
	if (!page) return { problem: NOT_LOADED };
	if (!page.exists) return { problem: `no Wiktionnaire page for "${title}"` };
	if (!page.text) return { problem: `the Wiktionnaire page for "${title}" has no French section` };
	const infos = P.posSections(page.text)
		.filter((s) => !s.flexion && kinds.includes(s.kind))
		.map(P.analyzePos);
	if (infos.length === 0) return { problem: `no ${kinds[0]} section in the French entry of "${title}"` };
	for (const info of infos) {
		for (const t of info.templates) {
			if (!P.fold(t.name).startsWith('fr-') || handled(t.name)) continue;
			// Templates of other kinds of pages (conjugation, inflected forms…) are not inflection templates of this entry.
			if (/^fr-(verbe-flexion|conj|adj-flexion|nom-flexion)/.test(P.fold(t.name))) continue;
			const users = ctx.unsupported.get(t.name) ?? new Set<string>();
			users.add(entry.id);
			ctx.unsupported.set(t.name, users);
		}
	}
	return { infos };
}

/** Checks the page of a form: is it recognized as `feature` of `lemma`? */
function reverseCheck(ctx: Context, lemma: string, form: string, feature: P.Feature, label: string): Outcome {
	if (P.sameForm(form, lemma)) {
		return { status: 'unverified', message: `same word as the dictionary form "${lemma}"; could not confirm it as ${label}` };
	}
	const page = ctx.store.get(form);
	if (!page) return { status: 'unverified', message: NOT_LOADED };
	if (!page.exists) return { status: 'check', message: `no Wiktionnaire page for "${form}"` };
	if (!page.text) return { status: 'check', message: `the Wiktionnaire page for "${form}" has no French section` };
	switch (P.checkFlexion(page.text, lemma, feature)) {
		case 'confirmed':
			return { status: 'ok', message: `the page for "${form}" gives it as ${label} of "${lemma}"` };
		case 'mentions':
			return {
				status: 'unverified',
				message: `the page for "${form}" mentions "${lemma}", but could not confirm it as ${label}`
			};
		case 'unrelated':
			return { status: 'check', message: `the page for "${form}" does not mention "${lemma}"` };
	}
}

function genderResult(mk: Make, field: string, gender: 'm' | 'f' | 'mf', infos: P.PosInfo[]): FieldResult {
	const { verdict, found } = P.compareGender(gender, infos);
	if (verdict === 'ok') return mk(field, gender, { status: 'ok', message: 'matches Wiktionnaire' });
	if (verdict === 'unknown') {
		return mk(field, gender, { status: 'unverified', message: 'Wiktionnaire does not state the gender on this page' });
	}
	return mk(field, gender, { status: 'check', message: `Wiktionnaire gives: ${found}`, wiktionary: found });
}

function pluralResult(
	ctx: Context,
	mk: Make,
	infos: P.PosInfo[],
	lemma: string,
	plural: string,
	field: string
): FieldResult {
	const expected = infos.flatMap((i) => P.expectedNounPlurals(lemma, i.templates) ?? []);
	if (P.includesForm(expected, plural)) {
		return mk(field, plural, { status: 'ok', message: 'matches the inflection template' });
	}
	const reverse = reverseCheck(ctx, lemma, plural, { kind: 'plural' }, 'the plural');
	if (reverse.status === 'ok') return mk(field, plural, reverse);
	if (expected.length) {
		const found = expected.join(' / ');
		return mk(field, plural, { status: 'check', message: `the template gives: ${found}`, wiktionary: found });
	}
	return mk(field, plural, reverse);
}

/* ---------- Nouns and noun phrases ---------- */

function checkNoun(ctx: Context, e: Extract<Entry, { type: 'noun' }>, mk: Make): FieldResult[] {
	const lemma = lemmaSections(ctx, e, e.word, ['nom', 'nom commun'], P.isNounTemplateHandled);
	const fields: [string, string][] = [['gender', e.gender], ['plural', e.plural]];
	if (e.feminine) fields.push(['feminine.word', e.feminine.word], ['feminine.plural', e.feminine.plural]);
	if ('problem' in lemma) {
		return fields.map(([f, v]) => mk(f, v, { status: 'unverified', message: lemma.problem }));
	}
	const out = [genderResult(mk, 'gender', e.gender, lemma.infos), pluralResult(ctx, mk, lemma.infos, e.word, e.plural, 'plural')];
	if (e.feminine) out.push(...checkFeminine(ctx, e, e.feminine, lemma.infos, mk));
	return out;
}

function checkFeminine(
	ctx: Context,
	e: Extract<Entry, { type: 'noun' }>,
	feminine: NonNullable<Extract<Entry, { type: 'noun' }>['feminine']>,
	infos: P.PosInfo[],
	mk: Make
): FieldResult[] {
	const candidates = infos.flatMap((i) => i.feminineEquivalents);
	const listed = candidates.join(' / ');
	let word: FieldResult;
	const page = ctx.store.get(feminine.word);
	if (P.includesForm(candidates, feminine.word)) {
		word = mk('feminine.word', feminine.word, { status: 'ok', message: 'listed as the feminine equivalent' });
	} else if (!page) {
		word = mk('feminine.word', feminine.word, { status: 'unverified', message: NOT_LOADED });
	} else if (!page.exists) {
		word = mk('feminine.word', feminine.word, {
			status: 'check',
			message: `no Wiktionnaire page for "${feminine.word}"${listed ? `; the masculine page lists: ${listed}` : ''}`,
			wiktionary: listed || undefined
		});
	} else if (candidates.length) {
		word = mk('feminine.word', feminine.word, {
			status: 'check',
			message: `the masculine page lists: ${listed}`,
			wiktionary: listed
		});
	} else if (page.text && P.mentionsLemma(page.text, e.word)) {
		word = mk('feminine.word', feminine.word, {
			status: 'ok',
			message: `the page for "${feminine.word}" exists and links to "${e.word}"`
		});
	} else {
		word = mk('feminine.word', feminine.word, {
			status: 'unverified',
			message: `the page for "${feminine.word}" exists but is not linked to "${e.word}"`
		});
	}

	const femLemma = lemmaSections(ctx, e, feminine.word, ['nom', 'nom commun'], P.isNounTemplateHandled);
	const plural =
		'problem' in femLemma
			? mk('feminine.plural', feminine.plural, { status: 'unverified', message: femLemma.problem })
			: pluralResult(ctx, mk, femLemma.infos, feminine.word, feminine.plural, 'feminine.plural');
	return [word, plural];
}

function checkNounPhrase(ctx: Context, e: Extract<Entry, { type: 'phrase' }>, mk: Make): FieldResult[] {
	const g = e.grammar;
	if (g.kind !== 'nounPhrase') return []; // fixed phrases have no gender or plural to check
	const fields: [string, string][] = [['grammar.gender', g.gender]];
	if (g.plural) fields.push(['grammar.plural', g.plural]);
	const lemma = lemmaSections(ctx, e, e.word, ['nom', 'nom commun', 'locution nominale'], P.isNounTemplateHandled);
	if ('problem' in lemma) {
		return fields.map(([f, v]) => mk(f, v, { status: 'unverified', message: lemma.problem }));
	}
	const out = [genderResult(mk, 'grammar.gender', g.gender, lemma.infos)];
	if (g.plural) out.push(pluralResult(ctx, mk, lemma.infos, e.word, g.plural, 'grammar.plural'));
	return out;
}

/* ---------- Adjectives ---------- */

function checkAdjective(ctx: Context, e: Extract<Entry, { type: 'adjective' }>, mk: Make): FieldResult[] {
	const targets = [
		{ key: 'f', feature: 'fs', label: 'the feminine' },
		{ key: 'mp', feature: 'mp', label: 'the masculine plural' },
		{ key: 'fp', feature: 'fp', label: 'the feminine plural' }
	] as const;
	const lemma = lemmaSections(ctx, e, e.word, ['adjectif'], P.isAdjectiveTemplateHandled);
	if ('problem' in lemma) {
		return targets.map((t) => mk(`forms.${t.key}`, e.forms[t.key], { status: 'unverified', message: lemma.problem }));
	}
	const expected = lemma.infos.map((i) => P.expectedAdjectiveForms(e.word, i.templates)).filter((x) => x !== null);
	return targets.map(({ key, feature, label }) => {
		const field = `forms.${key}`;
		const value = e.forms[key];
		const given = expected.flatMap((x) => x[feature]);
		if (P.includesForm(given, value)) return mk(field, value, { status: 'ok', message: 'matches the inflection template' });
		const reverse = reverseCheck(ctx, e.word, value, { kind: feature }, label);
		if (reverse.status === 'ok') return mk(field, value, reverse);
		if (given.length) {
			const found = given.join(' / ');
			return mk(field, value, { status: 'check', message: `the template gives: ${found}`, wiktionary: found });
		}
		return mk(field, value, reverse);
	});
}

/* ---------- Verbs ---------- */

function checkVerb(ctx: Context, e: Extract<Entry, { type: 'verb' }>, mk: Make): FieldResult[] {
	const out: FieldResult[] = [];
	// Check the verb itself for expressions such as "avoir besoin de".
	const infinitive = e.word.replace(/^s(?:e |['’])/, '');
	const lemma = infinitive.includes(' ') ? infinitive.split(' ')[0] : e.word;
	// The lemma page is read only to learn which inflection templates exist (reported when not understood).
	lemmaSections(ctx, e, lemma, ['verbe'], () => false);

	out.push(mk('participle', e.participle, reverseCheck(ctx, lemma, e.participle, { kind: 'participle' }, 'the past participle')));

	const conj = ctx.store.get(conjugationTitle(lemma));
	if (!conj) {
		out.push(mk('auxiliary', e.auxiliary, { status: 'unverified', message: NOT_LOADED }));
	} else if (!conj.exists) {
		out.push(mk('auxiliary', e.auxiliary, { status: 'unverified', message: `no conjugation page for "${lemma}"` }));
	} else {
		const found = conj.text ? P.detectAuxiliary(conj.text) : null;
		if (!found) {
			out.push(mk('auxiliary', e.auxiliary, { status: 'unverified', message: 'could not read the passé composé on the conjugation page' }));
		} else if (found === e.auxiliary) {
			out.push(mk('auxiliary', e.auxiliary, { status: 'ok', message: `the conjugation page forms the passé composé with ${found} (${conj.text})` }));
		} else {
			out.push(
				mk('auxiliary', e.auxiliary, {
					status: 'check',
					message: `the conjugation page forms the passé composé with ${found} (${conj.text})`,
					wiktionary: found
				})
			);
		}
	}

	for (const person of P.PERSONS) {
		const form = e.present[person];
		out.push(mk(`present.${person}`, form, reverseCheck(ctx, lemma, form, { kind: 'present', person }, `the present (${person})`)));
	}
	return out;
}

/* ---------- Entry point ---------- */

/** All the checks of one entry. Fixed phrases have nothing to check and return []. */
export function checkEntry(entry: Entry, ctx: Context): FieldResult[] {
	const mk: Make = (field, entryValue, outcome) => ({
		id: entry.id,
		word: entry.word,
		type: entry.type,
		field,
		entryValue,
		...outcome
	});
	switch (entry.type) {
		case 'noun':
			return checkNoun(ctx, entry, mk);
		case 'phrase':
			return checkNounPhrase(ctx, entry, mk);
		case 'adjective':
			return checkAdjective(ctx, entry, mk);
		case 'verb':
			return checkVerb(ctx, entry, mk);
		case 'numeral':
			return [];
	}
}

/**
 * Marks as `accepted` the `check` and `unverified` fields that have an exception (same entry, same field,
 * same value). Returns also the exceptions that matched nothing (the entry changed, or the field is now fine).
 */
export function applyExceptions(
	results: FieldResult[],
	exceptions: WiktionaryException[]
): { results: FieldResult[]; unused: WiktionaryException[] } {
	const used = new Set<WiktionaryException>();
	const out = results.map((r) => {
		if (r.status !== 'check' && r.status !== 'unverified') return r;
		const ex = exceptions.find((x) => x.id === r.id && x.field === r.field && P.sameForm(x.value, r.entryValue));
		if (!ex) return r;
		used.add(ex);
		return { ...r, status: 'accepted' as const, acceptedNote: ex.note };
	});
	return { results: out, unused: exceptions.filter((x) => !used.has(x)) };
}
