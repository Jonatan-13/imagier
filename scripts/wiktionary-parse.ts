/**
 * Reads Wiktionnaire wikitext. Pure functions (no network, no files), so they can be tested.
 * Used by `wiktionary-check.ts`.
 *
 * The rules are written from the documentation of the templates, and real pages vary a lot.
 * That is why every function answers "I don't know" (`null`, `'mentions'`) instead of guessing:
 * a wrong "this is fine" or a false alarm is worse than "could not verify".
 */

export interface Template {
	/** Name as written, trimmed (`fr-rég`). */
	name: string;
	/** Positional arguments, trimmed. */
	args: string[];
	/** Named arguments (`p=chevaux`), trimmed. */
	named: Record<string, string>;
}

/** Lowercase, no accents, straight apostrophes. For template names and grammar phrases, not for comparing words. */
export function fold(text: string): string {
	return text
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[’‘]/g, "'")
		.toLowerCase()
		.trim();
}

/** Normal form to compare two spellings: keeps accents (élève ≠ eleve), ignores case and apostrophe style. */
export function normalizeForm(text: string): string {
	return text.normalize('NFC').replace(/[’‘]/g, "'").toLowerCase().trim();
}

export const sameForm = (a: string, b: string) => normalizeForm(a) === normalizeForm(b);
export const includesForm = (list: string[], value: string) => list.some((x) => sameForm(x, value));

/* ---------- Templates ---------- */

/** Splits at the pipes that are not inside `[[ ]]` or `{{ }}`. */
function splitTopLevel(text: string): string[] {
	const parts: string[] = [];
	let braces = 0;
	let links = 0;
	let start = 0;
	for (let i = 0; i < text.length; i++) {
		const two = text.slice(i, i + 2);
		if (two === '{{') {
			braces++;
			i++;
		} else if (two === '}}') {
			braces = Math.max(0, braces - 1);
			i++;
		} else if (two === '[[') {
			links++;
			i++;
		} else if (two === ']]') {
			links = Math.max(0, links - 1);
			i++;
		} else if (text[i] === '|' && braces === 0 && links === 0) {
			parts.push(text.slice(start, i));
			start = i + 1;
		}
	}
	parts.push(text.slice(start));
	return parts;
}

function parseTemplate(inner: string): Template {
	const [name, ...rest] = splitTopLevel(inner);
	const template: Template = { name: name.trim(), args: [], named: {} };
	for (const part of rest) {
		const m = /^([^=\s{}[\]][^={}[\]]*?)\s*=\s*([\s\S]*)$/.exec(part.trim());
		if (m) template.named[m[1]] = m[2].trim();
		else template.args.push(part.trim());
	}
	return template;
}

/** The templates written at the top level of the text (not the ones nested inside another template). */
export function parseTemplates(text: string): Template[] {
	const out: Template[] = [];
	let i = 0;
	while (i < text.length) {
		const open = text.indexOf('{{', i);
		if (open === -1) break;
		let depth = 0;
		let j = open;
		for (; j < text.length; j++) {
			if (text.startsWith('{{', j)) {
				depth++;
				j++;
			} else if (text.startsWith('}}', j)) {
				depth--;
				j++;
				if (depth === 0) break;
			}
		}
		if (depth !== 0) break; // unbalanced braces: stop
		out.push(parseTemplate(text.slice(open + 2, j - 1)));
		i = j + 1;
	}
	return out;
}

/** Text of a wikitext fragment without markup (keeps the words of links and of `{{lien}}`). */
export function plainText(wikitext: string): string {
	return wikitext
		.replace(/\{\{(?:lien|l)\|([^|}]+)[^}]*\}\}/gi, '$1')
		.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
		.replace(/\[\[([^\]]+)\]\]/g, '$1')
		.replace(/\{\{[^{}]*\}\}/g, ' ')
		.replace(/'{2,}/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True if the text links to `lemma` (`[[lemma]]`, `{{lien|lemma|fr}}`) or names it as `inf=lemma`. */
export function mentionsLemma(text: string, lemma: string): boolean {
	const l = escapeRegExp(lemma.normalize('NFC').replace(/[’‘]/g, "'"));
	const re = new RegExp(
		`\\[\\[${l}(#[^\\]|]*)?(\\||\\]\\])|\\{\\{(lien|l)\\|${l}(\\||\\}\\})|inf\\s*=\\s*${l}(\\s|\\||\\}|$)`,
		'i'
	);
	return re.test(text.normalize('NFC').replace(/[’‘]/g, "'"));
}

/* ---------- Sections ---------- */

/** The French section of a page (from `== {{langue|fr}} ==` to the next language), or null if there is none. */
export function extractFrench(wikitext: string): string | null {
	const lines = wikitext.split(/\r?\n/);
	const start = lines.findIndex((l) => /^==\s*\{\{langue\|fr\}\}\s*==\s*$/i.test(l.trim()));
	if (start === -1) return null;
	let end = lines.length;
	for (let i = start + 1; i < lines.length; i++) {
		if (/^==[^=]/.test(lines[i])) {
			end = i;
			break;
		}
	}
	return lines.slice(start, end).join('\n');
}

export interface PosSection {
	/** Part of speech as Wiktionnaire names it, folded: `nom`, `adjectif`, `verbe`, `locution nominale`… */
	kind: string;
	/** True for pages of inflected forms (`{{S|nom|fr|flexion}}`). */
	flexion: boolean;
	body: string;
}

const POS_HEADING = /^=+\s*\{\{S\|([^|}]+)\|fr(\|[^}]*)?\}\}/;

/** Part-of-speech sections of the French text. */
export function posSections(french: string): PosSection[] {
	const sections: PosSection[] = [];
	let current: { kind: string; flexion: boolean; lines: string[] } | null = null;
	const close = () => {
		if (current) sections.push({ kind: current.kind, flexion: current.flexion, body: current.lines.join('\n') });
	};
	for (const line of french.split(/\r?\n/)) {
		if (line.startsWith('=')) {
			close();
			const m = POS_HEADING.exec(line.trim());
			current = m
				? { kind: fold(m[1]), flexion: /(^|\|)flexion(\||$)/.test(m[2] ?? ''), lines: [] }
				: null;
		} else if (current) {
			current.lines.push(line);
		}
	}
	close();
	return sections;
}

/** Definition lines (`# …`), raw. Examples (`#*`) and sub-definitions are left out. */
export function definitionLines(text: string): string[] {
	return text.split(/\r?\n/).filter((l) => /^#(?![*:#;])/.test(l));
}

/* ---------- Gender and feminine ---------- */

/** Gender templates on the headword line. `{{mf?}}` (unknown gender) is deliberately not listed. */
const GENDER_TEMPLATES: Record<string, ('m' | 'f')[] | 'common'> = {
	m: ['m'],
	f: ['f'],
	mf: 'common',
	mplur: ['m'],
	fplur: ['f']
};

export interface PosInfo {
	kind: string;
	flexion: boolean;
	templates: Template[];
	genders: Set<'m' | 'f'>;
	/** `{{mf}}`: one word for both genders (un élève / une élève). */
	common: boolean;
	/** Feminine forms given with `{{équiv-pour|une femelle|chatte}}`. */
	feminineEquivalents: string[];
}

export function analyzePos(section: PosSection): PosInfo {
	const headword = section.body.split(/\r?\n/).find((l) => l.trimStart().startsWith("'''")) ?? '';
	const genders = new Set<'m' | 'f'>();
	let common = false;
	for (const t of parseTemplates(headword)) {
		const rule = GENDER_TEMPLATES[fold(t.name).replace(/\s+/g, '')];
		if (rule === 'common') common = true;
		else if (rule) for (const g of rule) genders.add(g);
	}
	const templates = parseTemplates(section.body);
	const feminineEquivalents = templates
		.filter((t) => fold(t.name) === 'equiv-pour')
		.flatMap((t) => t.args.slice(1))
		.map(plainText)
		.filter(Boolean);
	return { kind: section.kind, flexion: section.flexion, templates, genders, common, feminineEquivalents };
}

/** Compares the gender of an entry with what Wiktionnaire says (`unknown` if it says nothing usable). */
export function compareGender(
	gender: 'm' | 'f' | 'mf',
	infos: Pick<PosInfo, 'genders' | 'common'>[]
): { verdict: 'ok' | 'different' | 'unknown'; found: string } {
	const m = infos.some((i) => i.genders.has('m'));
	const f = infos.some((i) => i.genders.has('f'));
	const common = infos.some((i) => i.common);
	const found = common ? 'mf' : [m && 'm', f && 'f'].filter(Boolean).join('/');
	if (!m && !f && !common) return { verdict: 'unknown', found: '' };
	const ok = gender === 'mf' ? common || (m && f) : gender === 'm' ? m || common : f || common;
	return { verdict: ok ? 'ok' : 'different', found };
}

/* ---------- Forms computed from inflection templates ---------- */

const NOUN_TEMPLATES_HANDLED = new Set(['fr-reg', 'fr-inv', 'fr-reg-x', 'fr-reg-al', 'fr-accord-mf']);

/**
 * Plural(s) that the inflection templates of a noun give, or null if none is a template we understand.
 * - `{{fr-rég|pron}}`: singular + s, unless `p=` (and `p2=`…) give another one.
 * - `{{fr-inv|pron}}`: invariable (the plural is the same word).
 * - `{{fr-rég-x|pron|s=oiseau}}`: singular + x. `{{fr-rég-al|hôpit|…}}`: -al becomes -aux.
 * - `{{fr-accord-mf|s=cheval|p=chevaux|…}}`: nouns that also take this template; `p=` or singular + s.
 */
export function expectedNounPlurals(title: string, templates: Template[]): string[] | null {
	for (const t of templates) {
		const name = fold(t.name);
		if (name === 'fr-reg' || name === 'fr-accord-mf') {
			const given = ['p', 'p2', 'p3', 'p4'].map((k) => t.named[k]).filter(Boolean).map(plainText);
			return given.length ? given : [`${plainText(t.named.s ?? title)}s`];
		}
		if (name === 'fr-inv') return [plainText(t.named.p ?? t.named.s ?? title)];
		if (name === 'fr-reg-x') {
			const given = ['p', 'p2'].map((k) => t.named[k]).filter(Boolean).map(plainText);
			return given.length ? given : [`${plainText(t.named.s ?? title)}x`];
		}
		if (name === 'fr-reg-al') {
			const given = ['p', 'p2'].map((k) => t.named[k]).filter(Boolean).map(plainText);
			if (given.length) return given;
			const word = plainText(t.named.s ?? title);
			if (word.endsWith('al')) return [`${word.slice(0, -2)}aux`];
		}
	}
	return null;
}

export const isNounTemplateHandled = (name: string) => NOUN_TEMPLATES_HANDLED.has(fold(name));

export interface AdjectiveForms {
	fs: string[];
	mp: string[];
	fp: string[];
}

/** Endings handled by the `fr-accord-<ending>` templates: how the other forms are built from the title. */
const ADJECTIVE_SUFFIX_RULES: Record<string, { suffix: string; build: (title: string, stem: string) => AdjectiveForms }> = {
	'fr-accord-eau': {
		suffix: 'eau',
		build: (t, s) => ({ fs: [`${s}elle`], mp: [`${t}x`], fp: [`${s}elles`] })
	},
	'fr-accord-al': {
		suffix: 'al',
		build: (_t, s) => ({ fs: [`${s}ale`], mp: [`${s}aux`], fp: [`${s}ales`] })
	},
	'fr-accord-el': {
		suffix: 'el',
		build: (t, s) => ({ fs: [`${s}elle`], mp: [`${t}s`], fp: [`${s}elles`] })
	},
	'fr-accord-eux': {
		suffix: 'eux',
		build: (t, s) => ({ fs: [`${s}euse`], mp: [t], fp: [`${s}euses`] })
	},
	'fr-accord-en': {
		suffix: 'en',
		build: (t, s) => ({ fs: [`${s}enne`], mp: [`${t}s`], fp: [`${s}ennes`] })
	},
	'fr-accord-er': {
		suffix: 'er',
		build: (t, s) => ({ fs: [`${s}ère`], mp: [`${t}s`], fp: [`${s}ères`] })
	}
};

const ADJECTIVE_TEMPLATES_HANDLED = new Set([
	'fr-accord-reg',
	'fr-accord-cons',
	'fr-accord-mf',
	'fr-accord-mixte',
	...Object.keys(ADJECTIVE_SUFFIX_RULES)
]);

export const isAdjectiveTemplateHandled = (name: string) => ADJECTIVE_TEMPLATES_HANDLED.has(fold(name));

/** Feminine and plural forms that the adjective templates give, or null if none is a template we understand. */
export function expectedAdjectiveForms(title: string, templates: Template[]): AdjectiveForms | null {
	for (const t of templates) {
		const name = fold(t.name);
		const n = (key: string) => (t.named[key] ? plainText(t.named[key]) : undefined);
		if (name === 'fr-accord-reg' || name === 'fr-accord-cons') {
			return { fs: [n('fs') ?? `${title}e`], mp: [n('mp') ?? `${title}s`], fp: [n('fp') ?? `${title}es`] };
		}
		if (name === 'fr-accord-mf') {
			return { fs: [n('fs') ?? title], mp: [n('mp') ?? `${title}s`], fp: [n('fp') ?? `${title}s`] };
		}
		if (name === 'fr-accord-mixte') {
			const fs = n('fs');
			const mp = n('mp');
			const fp = n('fp');
			if (fs && mp && fp) return { fs: [fs], mp: [mp], fp: [fp] };
			return null; // forms are not all given as named parameters
		}
		const rule = ADJECTIVE_SUFFIX_RULES[name];
		if (rule && title.endsWith(rule.suffix)) return rule.build(title, title.slice(0, -rule.suffix.length));
	}
	return null;
}

/* ---------- Pages of inflected forms ---------- */

export type Person = 'je' | 'tu' | 'il' | 'nous' | 'vous' | 'ils';
export const PERSONS: Person[] = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];

export type Feature =
	| { kind: 'plural' }
	| { kind: 'fs' }
	| { kind: 'mp' }
	| { kind: 'fp' }
	| { kind: 'participle' }
	| { kind: 'present'; person: Person };

const PERSON_TEXT: Record<Person, RegExp> = {
	je: /premiere personne du singulier/,
	tu: /deuxieme personne du singulier/,
	il: /troisieme personne du singulier/,
	nous: /premiere personne du pluriel/,
	vous: /deuxieme personne du pluriel/,
	ils: /troisieme personne du pluriel/
};

/** Parameters of `{{fr-verbe-flexion}}` that mark "indicative present, person X". */
const PERSON_PARAM: Record<Person, string> = {
	je: 'ind.p.1s',
	tu: 'ind.p.2s',
	il: 'ind.p.3s',
	nous: 'ind.p.1p',
	vous: 'ind.p.2p',
	ils: 'ind.p.3p'
};

const truthy = (v: string | undefined) => v !== undefined && v.trim() !== '' && !/^(non|no|0|false)$/i.test(v.trim());

/** Does a definition line (already folded, no markup) describe this feature? Deliberately loose about the wording. */
function describes(line: string, f: Feature): boolean {
	const plural = /\bpluriel\b/.test(line);
	const feminine = /\bfeminin\b/.test(line);
	switch (f.kind) {
		case 'plural':
			return plural;
		case 'fs':
			return feminine && !plural;
		case 'mp':
			return plural && !feminine;
		case 'fp':
			return feminine && plural;
		case 'participle':
			return /\bparticipe\b/.test(line) && /\bpasse\b/.test(line);
		case 'present':
			return /\bindicatif\b/.test(line) && /\bpresent\b/.test(line) && PERSON_TEXT[f.person].test(line);
	}
}

export type FlexionVerdict = 'confirmed' | 'mentions' | 'unrelated';

/**
 * Looks at the French text of the page of a form (say "chevaux") and decides whether it is that
 * feature of `lemma` (say the plural of "cheval").
 * - confirmed: a definition line (or a flexion template) names the lemma and the feature.
 * - mentions: the page names the lemma but the feature could not be recognized.
 * - unrelated: the page never names the lemma.
 */
export function checkFlexion(text: string, lemma: string, feature: Feature): FlexionVerdict {
	if (!mentionsLemma(text, lemma)) return 'unrelated';
	for (const raw of definitionLines(text)) {
		if (mentionsLemma(raw, lemma) && describes(fold(plainText(raw)), feature)) return 'confirmed';
	}
	if (feature.kind === 'present') {
		const key = PERSON_PARAM[feature.person];
		for (const t of parseTemplates(text)) {
			if (fold(t.name).startsWith('fr-verbe-flexion') && truthy(t.named[key])) return 'confirmed';
		}
	}
	return 'mentions';
}

/* ---------- Auxiliary of a verb ---------- */

/**
 * The conjugation pages (`Conjugaison:français/<verb>`) only hold a template call such as
 * `{{fr-conj-3-aller||||}}`, so the auxiliary is not written in their wikitext. The command asks the API
 * to expand the page and keeps only the first person of the passé composé (`je suis allé`, `j’ai parlé`),
 * which is what `detectAuxiliary` reads.
 */
export function passeComposeFirstPerson(expanded: string): string | null {
	const cleaned = expanded
		.replace(/<nowiki\s*\/>/g, '')
		.replace(/<nowiki>([\s\S]*?)<\/nowiki>/g, '$1')
		.replace(/&nbsp;| /g, ' ');
	const start = cleaned.search(/Passé composé/i);
	if (start === -1) return null;
	const m = /nowrap"\|\s*(j[’']\s*ai|je\s+suis)\s*\n\|[^|\n]*\|\s*([^\s|<\n]+)/.exec(cleaned.slice(start, start + 1500));
	if (!m) return null;
	const pronoun = /^j/.test(m[1]) && !/suis/.test(m[1]) ? "j'ai" : 'je suis';
	return `${pronoun} ${m[2]}`;
}

/** Reads the auxiliary from the text kept by `passeComposeFirstPerson` (`je suis allé` → être, `j'ai parlé` → avoir). */
export function detectAuxiliary(passeCompose: string): 'avoir' | 'être' | null {
	const text = passeCompose.trim().toLowerCase().replace(/[’‘]/g, "'");
	if (/^j'\s*ai\b/.test(text)) return 'avoir';
	if (/^je\s+suis\b/.test(text)) return 'être';
	return null;
}
