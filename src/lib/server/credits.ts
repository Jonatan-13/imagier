import { creditsFileSchema, toolsFileSchema, type Credit, type Tool } from '$lib/schema/credits';

/**
 * Loads and validates the credits registry (content/credits/). Runs only on the server (at build time):
 * if any JSON violates the schema, the build fails. Completeness rules (strict mode) are checked by `npm run validate`.
 */
const imageFiles = import.meta.glob('/content/credits/images/*.json', { eager: true, import: 'default' });
const toolsFile = import.meta.glob('/content/credits/tools.json', { eager: true, import: 'default' });

function load() {
	const credits = new Map<string, Credit>(); // key: "<theme>/<id>-<n>"
	const themeIllustrations = new Map<string, Credit>(); // key: illustration basename
	const problems: string[] = [];

	for (const [path, raw] of Object.entries(imageFiles)) {
		const parsed = creditsFileSchema.safeParse(raw);
		if (!parsed.success) {
			for (const issue of parsed.error.issues) problems.push(`${path}: ${issue.path.join('.')}: ${issue.message}`);
			continue;
		}
		for (const [key, credit] of Object.entries(parsed.data.images)) {
			if (parsed.data.theme === 'themes') themeIllustrations.set(key, credit);
			else credits.set(`${parsed.data.theme}/${key}`, credit);
		}
	}

	let tools: Tool[] = [];
	for (const [path, raw] of Object.entries(toolsFile)) {
		const parsed = toolsFileSchema.safeParse(raw);
		if (!parsed.success) {
			for (const issue of parsed.error.issues) problems.push(`${path}: ${issue.path.join('.')}: ${issue.message}`);
			continue;
		}
		tools = parsed.data.tools;
	}

	if (problems.length) throw new Error(`Invalid credits:\n  ${problems.join('\n  ')}`);
	return { credits, themeIllustrations, tools };
}

const { credits, themeIllustrations, tools } = load();

export function getThemeIllustrationCredit(basename: string): Credit | undefined {
	return themeIllustrations.get(basename);
}

/** Credit of photo `n` (starting at 1) of an entry, if there is one. */
export function getCredit(theme: string, id: string, n: number): Credit | undefined {
	return credits.get(`${theme}/${id}-${n}`);
}

/** Is photo `n` of this entry AI-generated? (Drives the "AI" badge.) */
export function isAiPhoto(theme: string, id: string, n: number): boolean {
	return getCredit(theme, id, n)?.origin === 'ai';
}

/** Photo numbers (starting at 1) of an entry that are AI-generated. */
export function aiPhotoNumbers(theme: string, id: string, count: number): number[] {
	const result: number[] = [];
	for (let n = 1; n <= count; n++) if (isAiPhoto(theme, id, n)) result.push(n);
	return result;
}

/** All credits, as `{ theme, key, credit }` (key = `<id>-<n>`). */
export function allCredits(): { theme: string; key: string; credit: Credit }[] {
	return [...credits].map(([path, credit]) => {
		const [theme, key] = path.split('/');
		return { theme, key, credit };
	});
}

export function getTool(id: string): Tool | undefined {
	return tools.find((tool) => tool.id === id);
}

/** Tools of a kind. If several versions of the same tool exist (terms updated), only the newest is returned. */
export function currentTools(kind: Tool['kind']): Tool[] {
	const byName = new Map<string, Tool>();
	for (const tool of tools.filter((x) => x.kind === kind)) {
		const previous = byName.get(tool.name);
		if (!previous || tool.termsReviewedAt > previous.termsReviewedAt) byName.set(tool.name, tool);
	}
	return [...byName.values()];
}
