import type { Verb } from '$lib/schema/vocab';

export interface Row {
	/** "je", "tu", "il / elle"… (con elisión aplicada si hace falta) */
	pronoun: string;
	/** Forma conjugada, sin el pronombre. */
	form: string;
}

const PRONOUNS = ['je', 'tu', 'il / elle', 'nous', 'vous', 'ils / elles'] as const;
const KEYS = ['je', 'tu', 'il', 'nous', 'vous', 'ils'] as const;

const AVOIR = ['ai', 'as', 'a', 'avons', 'avez', 'ont'];
const ETRE = ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'];
const ALLER = ['vais', 'vas', 'va', 'allons', 'allez', 'vont'];

/** "je" + palabra que empieza por vocal o h → "j'" (la h aspirada es rara en los verbos de A1-A2). */
const startsWithVowelSound = (s: string) => /^[aeiouyàâäéèêëîïôöùûüœh]/i.test(s);

function row(i: number, form: string): Row {
	const elide = i === 0 && startsWithVowelSound(form);
	return { pronoun: elide ? "j'" : PRONOUNS[i], form };
}

/** Presente: se guarda en el JSON. */
export function present(v: Verb): Row[] {
	return KEYS.map((k, i) => row(i, v.present[k]));
}

/** Passé composé: se arma con el auxiliar y el participio. Con "être" se indica la concordancia. */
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

/** Futur proche: se arma con "aller" en presente + infinitivo. */
export function futurProche(v: Verb): Row[] {
	return ALLER.map((a, i) => row(i, `${a} ${v.word}`));
}
