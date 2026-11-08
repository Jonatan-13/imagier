import { z } from 'zod/v4';

/* ---------- Valores cerrados ---------- */

export const LEVELS = ['a1', 'a2'] as const;
export const THEMES = [
	'animals',
	'places',
	'objects',
	'people',
	'actions',
	'adjectives',
	'weather'
] as const;
export const REVIEW_STATUS = ['draft', 'reviewed'] as const;
export const EXAMPLE_SOURCES = ['ai', 'tatoeba', 'manual'] as const;

const ARTICLES = ['le', 'la', "l'", 'les'] as const;

/* ---------- Piezas pequeñas ---------- */

const text = z.string().trim().min(1);

/** Identificador estable: minúsculas, números y guiones (sin tildes). Ej.: `chat`, `lunettes-de-soleil`. */
export const idSchema = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id: solo minúsculas sin tildes, números y guiones');

const esEn = z.strictObject({ es: text, en: text });
const frEsEn = z.strictObject({ fr: text, es: text, en: text });

const status = z.enum(REVIEW_STATUS);

/** Una foto. El archivo se deriva del id y la posición (`chat-1.webp`, `chat-2.webp`…). */
const imageSchema = z.strictObject({
	alt: esEn
});

/** Una frase de ejemplo. El audio se deriva del id y la posición (`chat.ex1.slow.mp3`…). */
const exampleSchema = z.strictObject({
	fr: text,
	es: text,
	en: text,
	source: z.enum(EXAMPLE_SOURCES),
	/** Solo si source = 'tatoeba': número de la frase, para atribuir. */
	tatoebaId: z.number().int().positive().optional(),
	status
});

/* ---------- Campos comunes a todos los tipos ---------- */

const common = {
	id: idSchema,
	level: z.enum(LEVELS),
	theme: z.enum(THEMES),
	status,
	translations: esEn,
	definitions: frEsEn,
	synonyms: z.array(text).default([]),
	antonyms: z.array(text).default([]),
	/** Mínimo 1 en el MVP; el objetivo es 3 o más. */
	images: z.array(imageSchema).min(1),
	/** Mínimo 1 (el MVP usa 2); el objetivo es 3 o más. */
	examples: z.array(exampleSchema).min(1)
};

/* ---------- Sustantivo ---------- */

const feminineForm = z.strictObject({
	word: text,
	article: z.enum(['la', "l'"]),
	plural: text
});

const nounSchema = z
	.strictObject({
		...common,
		type: z.literal('noun'),
		word: text,
		/** `mf` = nombre epiceno (un élève / une élève): misma palabra, dos artículos. */
		gender: z.enum(['m', 'f', 'mf']),
		article: z.enum(ARTICLES).optional(),
		articles: z.tuple([z.enum(['le', "l'"]), z.enum(['la', "l'"])]).optional(),
		plural: text,
		/** Solo cuando existe forma femenina propia (chat / chatte). */
		feminine: feminineForm.optional()
	})
	.superRefine((n, ctx) => {
		const add = (message: string, path: string) =>
			ctx.addIssue({ code: 'custom', message, path: [path] });

		if (n.gender === 'mf') {
			if (!n.articles) add("gender 'mf' requiere `articles` (masculino y femenino)", 'articles');
			if (n.article) add("gender 'mf' no usa `article`; usa `articles`", 'article');
			if (n.feminine) add("gender 'mf' no usa `feminine`", 'feminine');
		} else {
			if (!n.article) add('falta `article`', 'article');
			if (n.articles) add("`articles` solo se usa con gender 'mf'", 'articles');
		}
		if (n.feminine && n.gender !== 'm') {
			add('`feminine` solo se usa cuando el sustantivo base es masculino', 'feminine');
		}
		// `les` solo vale para plurales, no como artículo singular.
		if (n.article === 'les') add("`article` singular no puede ser 'les'", 'article');
	});

/* ---------- Verbo ---------- */

const persons = z.strictObject({
	je: text,
	tu: text,
	il: text,
	nous: text,
	vous: text,
	ils: text
});

const verbSchema = z.strictObject({
	...common,
	type: z.literal('verb'),
	/** Infinitivo. */
	word: text,
	group: z.union([z.literal(1), z.literal(2), z.literal(3)]),
	auxiliary: z.enum(['avoir', 'être']),
	participle: text,
	reflexive: z.boolean().optional(),
	/** Formas sin pronombre (la app añade je / j'). El futur proche y el passé composé se arman en la app. */
	present: persons
});

/* ---------- Adjetivo ---------- */

const adjectiveSchema = z.strictObject({
	...common,
	type: z.literal('adjective'),
	/** Forma de diccionario (masculino singular). */
	word: text,
	forms: z.strictObject({ m: text, f: text, mp: text, fp: text })
});

/* ---------- Expresión ---------- */

const nounPhrase = z
	.strictObject({
		kind: z.literal('nounPhrase'),
		gender: z.enum(['m', 'f']),
		number: z.enum(['singular', 'plural']),
		article: z.enum(ARTICLES),
		/** Solo si es singular. */
		plural: text.optional()
	})
	.superRefine((g, ctx) => {
		if (g.number === 'plural' && g.plural)
			ctx.addIssue({ code: 'custom', message: 'una expresión plural no lleva `plural`', path: ['plural'] });
		if (g.number === 'singular' && !g.plural)
			ctx.addIssue({ code: 'custom', message: 'falta `plural`', path: ['plural'] });
		if (g.number === 'plural' && g.article !== 'les')
			ctx.addIssue({ code: 'custom', message: "un plural usa el artículo 'les'", path: ['article'] });
		if (g.number === 'singular' && g.article === 'les')
			ctx.addIssue({ code: 'custom', message: "un singular no usa 'les'", path: ['article'] });
	});

const fixedPhrase = z.strictObject({ kind: z.literal('fixed') });

const phraseSchema = z.strictObject({
	...common,
	type: z.literal('phrase'),
	word: text,
	/** `nounPhrase` (lunettes de soleil) lleva género y artículo; `fixed` (à bientôt) no. */
	grammar: z.discriminatedUnion('kind', [nounPhrase, fixedPhrase])
});

/* ---------- Entrada y archivo de tema ---------- */

export const entrySchema = z.discriminatedUnion('type', [
	nounSchema,
	verbSchema,
	adjectiveSchema,
	phraseSchema
]);

/** Un archivo `content/vocab/<theme>.json`. */
export const vocabFileSchema = z.strictObject({
	/** Permite el autocompletado en VS Code. */
	$schema: z.string().optional(),
	theme: z.enum(THEMES),
	entries: z.array(entrySchema)
});

export type Entry = z.infer<typeof entrySchema>;
export type Noun = Extract<Entry, { type: 'noun' }>;
export type Verb = Extract<Entry, { type: 'verb' }>;
export type Adjective = Extract<Entry, { type: 'adjective' }>;
export type Phrase = Extract<Entry, { type: 'phrase' }>;
export type VocabFile = z.infer<typeof vocabFileSchema>;
