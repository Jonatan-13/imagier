import { z } from 'zod/v4';
import { idSchema } from './vocab';

const text = z.string().trim().min(1);

/**
 * A difference between an entry and Wiktionnaire that the author has looked at and accepts
 * (or a field the check cannot verify and the author has verified by hand).
 */
export const wiktionaryExceptionSchema = z.strictObject({
	id: idSchema,
	/** Path of the field as the report prints it: `gender`, `plural`, `feminine.word`, `forms.f`, `present.je`, `auxiliary`… */
	field: text,
	/** The value the entry has now. If the entry changes, the exception stops applying and the field is checked again. */
	value: text,
	/** Why it is fine. */
	note: text
});

/** `content/wiktionary-exceptions.json`. Edited by hand. */
export const wiktionaryExceptionsFileSchema = z.strictObject({
	/** Enables autocompletion in editors that support it. */
	$schema: z.string().optional(),
	exceptions: z.array(wiktionaryExceptionSchema)
});

export type WiktionaryException = z.infer<typeof wiktionaryExceptionSchema>;
export type WiktionaryExceptionsFile = z.infer<typeof wiktionaryExceptionsFileSchema>;
