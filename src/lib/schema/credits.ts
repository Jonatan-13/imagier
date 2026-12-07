import { z } from 'zod/v4';
import { REVIEW_STATUS, THEMES, idSchema } from './vocab';

/* ---------- Allowed photo sources ---------- */

export const STOCK_SOURCES = ['unsplash', 'pexels', 'pixabay'] as const;
export type StockSource = (typeof STOCK_SOURCES)[number];

/**
 * Fixed data of each source. The license and whether it requires attribution are not written photo by photo:
 * they come from here based on `source`. All three licenses allow commercial use and modification,
 * and do not require attribution (it is appreciated).
 */
export const SOURCE_INFO: Record<StockSource, { name: string; licenseName: string; licenseUrl: string }> = {
	unsplash: { name: 'Unsplash', licenseName: 'Unsplash License', licenseUrl: 'https://unsplash.com/license' },
	pexels: { name: 'Pexels', licenseName: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/' },
	pixabay: {
		name: 'Pixabay',
		licenseName: 'Pixabay Content License',
		licenseUrl: 'https://pixabay.com/en/service/license/'
	}
};

/* ---------- Small pieces ---------- */

const text = z.string().trim().min(1);
const url = z.url();
const date = z.iso.date();

/** A required field is missing in a `reviewed` entry: only enforced once it is marked as reviewed. */
function requireWhenReviewed(
	entry: Record<string, unknown>,
	fields: string[],
	ctx: { addIssue: (issue: { code: 'custom'; message: string; path: string[] }) => void }
) {
	if (entry.status !== 'reviewed') return;
	for (const field of fields) {
		if (entry[field] === undefined) {
			ctx.addIssue({
				code: 'custom',
				message: `\`${field}\` is missing (required in a reviewed entry)`,
				path: [field]
			});
		}
	}
}

/* ---------- Credits of a photo ---------- */

const common = {
	/** `draft`: entry created by `npm run images`, still to be completed. `reviewed`: data verified. */
	status: z.enum(REVIEW_STATUS),
	/** Are recognizable people visible? Must be answered (true/false) to become `reviewed`. */
	hasPeople: z.boolean().optional(),
	/** Are brands or logos visible? Must be answered (true/false) to become `reviewed`. */
	hasBrands: z.boolean().optional()
};

/** Photo from a free stock source (Unsplash, Pexels, Pixabay). */
const stockSchema = z
	.strictObject({
		...common,
		origin: z.literal('stock'),
		source: z.enum(STOCK_SOURCES).optional(),
		/** Author name as shown on the source site. */
		author: text.optional(),
		/** Author profile (optional). */
		authorUrl: url.optional(),
		/** Photo page on the source site. */
		url: url.optional()
	})
	.superRefine((e, ctx) =>
		requireWhenReviewed(e, ['source', 'author', 'url', 'hasPeople', 'hasBrands'], ctx)
	);

/** AI-generated image. The tool and its terms are described in tools.json (`toolTermsRef`). */
const aiSchema = z
	.strictObject({
		...common,
		origin: z.literal('ai'),
		/** `id` of the tool in content/credits/tools.json. */
		toolTermsRef: idSchema.optional(),
		model: text.optional(),
		date: date.optional(),
		/** Verbatim prompt used to generate the image. */
		prompt: text.optional(),
		/** Paraphrase of the generation request and any edits used for the final image. */
		promptSummary: text.optional()
	})
	.superRefine((e, ctx) => {
		requireWhenReviewed(e, ['toolTermsRef', 'model', 'date', 'hasPeople', 'hasBrands'], ctx);
		if (e.status === 'reviewed' && e.prompt === undefined && e.promptSummary === undefined) {
			ctx.addIssue({
				code: 'custom',
				message: 'A reviewed AI image needs a prompt or prompt summary',
				path: ['prompt']
			});
		}
	});

export const creditSchema = z.discriminatedUnion('origin', [stockSchema, aiSchema]);

/** A `content/credits/images/<theme>.json` file. The key of each photo is `<id>-<n>` (for example `chat-1`). */
export const imageCreditsFileSchema = z.strictObject({
	$schema: z.string().optional(),
	theme: z.enum(THEMES),
	images: z.record(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*-\d+$/, 'the key must be <id>-<n>'), creditSchema)
});

/** Theme card credits use the WebP basename as the key (for example `animals` or `animals-dark`). */
const themeCardCreditsFileSchema = z.strictObject({
	$schema: z.string().optional(),
	theme: z.literal('themes'),
	images: z.partialRecord(z.enum([...THEMES, ...THEMES.map((theme) => `${theme}-dark` as const)]), creditSchema)
});

export const creditsFileSchema = z.discriminatedUnion('theme', [imageCreditsFileSchema, themeCardCreditsFileSchema]);

/* ---------- Tools (tools.json) ---------- */

export const TOOL_KINDS = ['image', 'audio'] as const;

/** An AI tool (or speech synthesis tool) and the version of its terms that was reviewed. */
export const toolSchema = z.strictObject({
	id: idSchema,
	name: text,
	kind: z.enum(TOOL_KINDS),
	/** Model or voice names used under these terms. */
	model: z.union([text, z.array(text).min(1)]).optional(),
	/** Plan used (free, paid…). */
	plan: text,
	/** Date the terms were read. */
	termsReviewedAt: date,
	termsUrls: z.array(url).min(1),
	/** Permitted use of the generated output. */
	allowedUse: text,
	/** Ownership of the generated output. */
	ownership: text,
	restrictions: text.optional()
});

export const toolsFileSchema = z.strictObject({
	$schema: z.string().optional(),
	tools: z.array(toolSchema)
});

export type Credit = z.infer<typeof creditSchema>;
export type Tool = z.infer<typeof toolSchema>;
