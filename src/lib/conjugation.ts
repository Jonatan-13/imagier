import type { Verb } from './schema/vocab';

export interface Row {
	/** "je", "tu", "il / elle"… (with elision applied if needed) */
	pronoun: string;
	/** Conjugated form, without the pronoun. */
	form: string;
}

const PRONOUNS = ['je', 'tu', 'il / elle', 'nous', 'vous', 'ils / elles'] as const;
const KEYS = ['je', 'tu', 'il', 'nous', 'vous', 'ils'] as const;

const AVOIR = ['ai', 'as', 'a', 'avons', 'avez', 'ont'];
const ETRE = ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'];
const ALLER = ['vais', 'vas', 'va', 'allons', 'allez', 'vont'];

/** "je" + word starting with a vowel or h → "j'" (aspirated h is rare in A1-A2 verbs). */
const startsWithVowelSound = (s: string) => /^[aeiouyàâäéèêëîïôöùûüœh]/i.test(s);

function row(i: number, form: string): Row {
	const elide = i === 0 && startsWithVowelSound(form);
	return { pronoun: elide ? "j'" : PRONOUNS[i], form };
}

const REFLEXIVE = ['me', 'te', 'se', 'nous', 'vous', 'se'];

function withReflexive(v: Verb, i: number, form: string): string {
	if (!v.reflexive) return form;
	const pronoun = REFLEXIVE[i];
	return pronoun.endsWith('e') && startsWithVowelSound(form)
		? pronoun.slice(0, -1) + "'" + form
		: pronoun + ' ' + form;
}

function bareInfinitive(v: Verb): string {
	return v.reflexive ? v.word.replace(/^s(?:e |['’])/, '') : v.word;
}

// Keep the complement of expressions such as "faire du vélo" after the inflected verb.
function complement(v: Verb): string {
	const infinitive = bareInfinitive(v);
	const space = infinitive.indexOf(' ');
	return space < 0 ? '' : infinitive.slice(space);
}

/** Present tense: stored in the JSON. */
export function present(v: Verb): Row[] {
	return KEYS.map((k, i) => row(i, withReflexive(v, i, v.present[k]) + complement(v)));
}

/** Passé composé: built from the auxiliary and the participle. With "être" the agreement is indicated. */
export function passeCompose(v: Verb): Row[] {
	const aux = v.auxiliary === 'avoir' ? AVOIR : ETRE;
	return aux.map((a, i) => {
		let participle = v.participle;
		if (v.auxiliary === 'être') {
			participle += i >= 3 && participle.endsWith('s') ? (' / ' + participle + (i === 4 ? 'e(s)' : 'es')) : i >= 3 ? (i === 4 ? '(e)(s)' : '(e)s') : '(e)';
		}
		return row(i, withReflexive(v, i, `${a} ${participle}`) + complement(v));
	});
}

/** Futur proche: built from "aller" in the present + infinitive. */
export function futurProche(v: Verb): Row[] {
	const infinitive = bareInfinitive(v);
	return ALLER.map((a, i) => row(i, a + ' ' + withReflexive(v, i, infinitive)));
}
