import { z } from 'zod/v4';

/* ---------- Closed values ---------- */

export const LEVELS = ['a1', 'a2'] as const;
export const THEMES = [
	'animals',
	'places',
	'objects',
	'people',
	'actions',
	'adjectives',
	'weather',
	'numbers',
	'courtesy',
	'colors',
	'food',
	'nature',
	'clothing',
	'body',
	'emotions',
	'time',
	'transport',
	'space'
] as const;
export const REVIEW_STATUS = ['draft', 'reviewed'] as const;
export const EXAMPLE_SOURCES = ['ai', 'tatoeba', 'manual'] as const;

const ARTICLES = ['le', 'la', "l'", 'les'] as const;

/* ---------- Small pieces ---------- */

const text = z.string().trim().min(1);

/** Stable identifier: lowercase, digits and hyphens (no accents). E.g.: `chat`, `lunettes-de-soleil`. */
export const idSchema = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id: lowercase letters without accents, digits and hyphens only');

const esEn = z.strictObject({ es: text, en: text });
const frEsEn = z.strictObject({ fr: text, es: text, en: text });

const status = z.enum(REVIEW_STATUS);

/** A photo. The file is derived from the id and position (`chat-1.webp`, `chat-2.webp`…). */
const imageSchema = z.strictObject({
	alt: esEn
});

/** An example sentence. The audio is derived from the id and position (`chat.ex1.slow.mp3`…). */
const exampleSchema = z.strictObject({
	fr: text,
	es: text,
	en: text,
	source: z.enum(EXAMPLE_SOURCES),
	/** Only if source = 'tatoeba': sentence number, for attribution. */
	tatoebaId: z.number().int().positive().optional(),
	status
});

/* ---------- Fields common to all types ---------- */

const common = {
	id: idSchema,
	level: z.enum(LEVELS),
	theme: z.enum(THEMES),
	status,
	translations: esEn,
	definitions: frEsEn,
	synonyms: z.array(text).default([]),
	antonyms: z.array(text).default([]),
	/** Minimum 1 in the MVP; the goal is 3 or more. */
	images: z.array(imageSchema).min(1),
	/** Minimum 1 (the MVP uses 2); the goal is 3 or more. */
	examples: z.array(exampleSchema).min(1)
};

/* ---------- Noun ---------- */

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
		/** `mf` = common-gender noun (un élève / une élève): same word, two articles. */
		gender: z.enum(['m', 'f', 'mf']),
		article: z.enum(ARTICLES).optional(),
		articles: z.tuple([z.enum(['le', "l'"]), z.enum(['la', "l'"])]).optional(),
		plural: text,
		/** Only when there is a feminine form of its own (chat / chatte). */
		feminine: feminineForm.optional()
	})
	.superRefine((n, ctx) => {
		const add = (message: string, path: string) =>
			ctx.addIssue({ code: 'custom', message, path: [path] });

		if (n.gender === 'mf') {
			if (!n.articles) add("gender 'mf' requiere `articles` (masculino y femenino)", 'articles');
			if (n.article) add("gender 'mf' does not use `article`; use `articles`", 'article');
			if (n.feminine) add("gender 'mf' does not use `feminine`", 'feminine');
		} else {
			if (!n.article) add('`article` is missing', 'article');
			if (n.articles) add("`articles` is only used with gender 'mf'", 'articles');
		}
		if (n.feminine && n.gender !== 'm') {
			add('`feminine` is only used when the base noun is masculine', 'feminine');
		}
		// `les` is only valid for plurals, not as a singular article.
		if (n.article === 'les') add("a singular `article` cannot be 'les'", 'article');
	});

/* ---------- Verb ---------- */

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
	/** Infinitive. */
	word: text,
	group: z.union([z.literal(1), z.literal(2), z.literal(3)]),
	auxiliary: z.enum(['avoir', 'être']),
	participle: text,
	reflexive: z.boolean().optional(),
	/** Forms without pronoun (the app adds je / j'). Futur proche and passé composé are built in the app. */
	present: persons
});

/* ---------- Adjective ---------- */

const adjectiveSchema = z.strictObject({
	...common,
	type: z.literal('adjective'),
	/** Dictionary form (masculine singular). */
	word: text,
	forms: z.strictObject({ m: text, f: text, mp: text, fp: text })
});

const numeralSchema = z.strictObject({
	...common,
	type: z.literal('numeral'),
	word: text,
	value: z.number().int().nonnegative()
});

/* ---------- Phrase ---------- */

const nounPhrase = z
	.strictObject({
		kind: z.literal('nounPhrase'),
		gender: z.enum(['m', 'f']),
		number: z.enum(['singular', 'plural']),
		article: z.enum(ARTICLES),
		/** Only if singular. */
		plural: text.optional()
	})
	.superRefine((g, ctx) => {
		if (g.number === 'plural' && g.plural)
			ctx.addIssue({ code: 'custom', message: 'a plural phrase has no `plural`', path: ['plural'] });
		if (g.number === 'singular' && !g.plural)
			ctx.addIssue({ code: 'custom', message: '`plural` is missing', path: ['plural'] });
		if (g.number === 'plural' && g.article !== 'les')
			ctx.addIssue({ code: 'custom', message: "a plural uses the article 'les'", path: ['article'] });
		if (g.number === 'singular' && g.article === 'les')
			ctx.addIssue({ code: 'custom', message: "a singular does not use 'les'", path: ['article'] });
	});

const fixedPhrase = z.strictObject({ kind: z.literal('fixed') });

const phraseSchema = z.strictObject({
	...common,
	type: z.literal('phrase'),
	word: text,
	/** `nounPhrase` (lunettes de soleil) has gender and article; `fixed` (à bientôt) does not. */
	grammar: z.discriminatedUnion('kind', [nounPhrase, fixedPhrase])
});

/* ---------- Entry and theme file ---------- */

export const entrySchema = z.discriminatedUnion('type', [
	nounSchema,
	verbSchema,
	adjectiveSchema,
	numeralSchema,
	phraseSchema
]);

/** A `content/vocab/<theme>.json` file. */
export const vocabFileSchema = z.strictObject({
	/** Enables autocompletion in VS Code. */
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
