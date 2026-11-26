import type { Verb } from '$lib/schema/vocab';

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

/** Present tense: stored in the JSON. */
export function present(v: Verb): Row[] {
	return KEYS.map((k, i) => row(i, v.present[k]));
}

/** Passé composé: built from the auxiliary and the participle. With "être" the agreement is indicated. */
export function passeCompose(v: Verb): Row[] {
	const aux = v.auxiliary === 'avoir' ? AVOIR : ETRE;
	return aux.map((a, i) => {
		let participle = v.participle;
		if (v.auxiliary === 'être') {
			participle += i >= 3 ? (i === 4 ? '(e)(s)' : '(e)s') : '(e)';
		}
		return row(i, `${a} ${participle}`);
	});
}

/** Futur proche: built from "aller" in the present + infinitive. */
export function futurProche(v: Verb): Row[] {
	return ALLER.map((a, i) => row(i, `${a} ${v.word}`));
}
