import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { vocabFileSchema, THEMES } from '../src/lib/schema/vocab';
import { expectedAssets } from '../src/lib/schema/paths';
import { creditsFileSchema, toolsFileSchema, type Credit } from '../src/lib/schema/credits';
import { IMAGES_DIR, TOOLS_PATH, photosOnDisk } from './credits-io';

const checkAssets = process.argv.includes('--assets');
const dir = 'content/vocab';
const seen = new Map<string, string>();
const entryTheme = new Map<string, string>(); // id → theme (to check credits)
let errors = 0;
let total = 0;

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
	const raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
	const parsed = vocabFileSchema.safeParse(raw);
	if (!parsed.success) {
		errors++;
		console.error(`✗ ${file}`);
		for (const issue of parsed.error.issues) {
			console.error(`    ${issue.path.join('.')}: ${issue.message}`);
		}
		continue;
	}
	const data = parsed.data;
	if (data.theme !== basename(file, '.json')) {
		errors++;
		console.error(`✗ ${file}: theme "${data.theme}" does not match the file name`);
	}
	for (const e of data.entries) {
		total++;
		if (e.theme !== data.theme) {
			errors++;
			console.error(`✗ ${file}: "${e.id}" has theme "${e.theme}" but is in the file for "${data.theme}"`);
		}
		const prev = seen.get(e.id);
		if (prev) {
			errors++;
			console.error(`✗ duplicate id "${e.id}" (${prev} y ${file})`);
		}
		seen.set(e.id, file);
		entryTheme.set(e.id, e.theme);
		if (checkAssets) {
			for (const a of expectedAssets(e)) {
				if (!existsSync(join('static', a))) {
					errors++;
					console.error(`✗ ${file}: missing static/${a}`);
				}
			}
		}
	}
	console.log(`✓ ${file} (${data.entries.length} entries)`);
}

// UI texts: es.json and en.json must have exactly the same keys,
// and a visible name must exist for every theme.
const UI_LANGS = ['es', 'en', 'fr'] as const;
const ui = Object.fromEntries(
	UI_LANGS.map((l) => [l, JSON.parse(readFileSync(`content/ui/${l}.json`, 'utf8')) as Record<string, string>])
) as Record<(typeof UI_LANGS)[number], Record<string, string>>;
const allKeys = new Set(UI_LANGS.flatMap((l) => Object.keys(ui[l])));
for (const lang of UI_LANGS) {
	for (const key of allKeys) {
		if (!ui[lang][key]) {
			errors++;
			console.error(`✗ content/ui/${lang}.json: missing key "${key}"`);
		}
	}
	for (const theme of THEMES) {
		if (!ui[lang][`theme.${theme}`]) {
			errors++;
			console.error(`✗ content/ui/${lang}.json: missing "theme.${theme}"`);
		}
	}
}
console.log(`✓ content/ui (${allKeys.size} texts in ${UI_LANGS.join(', ')})`);

/* ---------- Photo credits ---------- */
// Local: a photo without complete credit only warns. When publishing (CI, or with --strict) it is an error.
// If there are no photos in static/img/, no credit is required.
const strict = process.argv.includes('--strict') || process.env.CI === 'true';
const creditWarn = (msg: string) => console.warn(`⚠ ${msg}`);
const creditFail = (msg: string) => {
	errors++;
	console.error(`✗ ${msg}`);
};
const issuesOf = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
	error.issues.map((i) => `    ${i.path.map(String).join('.')}: ${i.message}`).join('\n');
const preview = (list: string[]) =>
	list.slice(0, 5).join(', ') + (list.length > 5 ? `, … and ${list.length - 5} more` : '');

const toolIds = new Set<string>();
if (existsSync(TOOLS_PATH)) {
	const parsed = toolsFileSchema.safeParse(JSON.parse(readFileSync(TOOLS_PATH, 'utf8')));
	if (!parsed.success) {
		creditFail(`${TOOLS_PATH}\n${issuesOf(parsed.error)}`);
	} else {
		for (const tool of parsed.data.tools) {
			if (toolIds.has(tool.id)) creditFail(`${TOOLS_PATH}: id repetido "${tool.id}"`);
			toolIds.add(tool.id);
			// Terms of AI tools change: warn (never block) if they were reviewed more than 12 months ago.
			const cutoff = new Date();
			cutoff.setMonth(cutoff.getMonth() - 12);
			if (new Date(tool.termsReviewedAt) < cutoff) {
				creditWarn(`${TOOLS_PATH}: the terms of "${tool.id}" were reviewed on ${tool.termsReviewedAt} (more than 12 months ago); review them again`);
			}
		}
		console.log(`✓ ${TOOLS_PATH} (${toolIds.size} tool(s))`);
	}
} else {
	creditWarn(`${TOOLS_PATH} is missing`);
}

const credits = new Map<string, Map<string, Credit>>(); // theme → key (chat-1) → credit
if (existsSync(IMAGES_DIR)) {
	for (const file of readdirSync(IMAGES_DIR).filter((f) => f.endsWith('.json'))) {
		const parsed = creditsFileSchema.safeParse(JSON.parse(readFileSync(join(IMAGES_DIR, file), 'utf8')));
		if (!parsed.success) {
			creditFail(`${IMAGES_DIR}/${file}\n${issuesOf(parsed.error)}`);
			continue;
		}
		const { theme, images } = parsed.data;
		if (theme !== basename(file, '.json')) {
			creditFail(`${file}: theme "${theme}" does not match the file name`);
		}
		for (const [key, credit] of Object.entries(images)) {
			if (credit.origin === 'ai' && credit.toolTermsRef && !toolIds.has(credit.toolTermsRef)) {
				creditFail(`${file}: "${key}" uses tool "${credit.toolTermsRef}", which is not in tools.json`);
			}
			if (theme === 'themes') continue;
			const entryOf = entryTheme.get(key.replace(/-\d+$/, ''));
			if (!entryOf) {
				creditFail(`${file}: "${key}" does not match any vocabulary entry`);
			} else if (entryOf !== theme) {
				creditFail(`${file}: "${key}" belongs to theme "${entryOf}"; move its credit to ${entryOf}.json`);
			}
		}
		if (theme !== 'themes') credits.set(theme, new Map(Object.entries(images)));
	}
}

let photoCount = 0;
let reviewedCount = 0;
const pendingPhotos: string[] = [];
const withPeople: string[] = [];
const withBrands: string[] = [];
const photoKeys = new Set<string>();
for (const [theme, keys] of photosOnDisk()) {
	for (const key of keys) {
		photoCount++;
		photoKeys.add(`${theme}/${key}`);
		const credit = credits.get(theme)?.get(key);
		if (credit?.status !== 'reviewed') {
			pendingPhotos.push(`${theme}/${key}${credit ? ' (draft)' : ' (no entry)'}`);
			continue;
		}
		reviewedCount++;
		if (credit.hasPeople) withPeople.push(`${theme}/${key}`);
		if (credit.hasBrands) withBrands.push(`${theme}/${key}`);
	}
}
if (pendingPhotos.length) {
	if (strict) {
		for (const p of pendingPhotos) {
			const [name, ...note] = p.split(' ');
			creditFail(`static/img/${name}.webp: needs a credit with status "reviewed" ${note.join(' ')} → content/credits/images/`);
		}
	} else {
		creditWarn(`${pendingPhotos.length} photo(s) without a complete credit (an error when publishing): ${preview(pendingPhotos)}`);
	}
}
const orphanCredits = [...credits].flatMap(([theme, m]) =>
	[...m.keys()].filter((k) => !photoKeys.has(`${theme}/${k}`)).map((k) => `${theme}/${k}`)
);
if (orphanCredits.length) {
	creditWarn(`${orphanCredits.length} credit(s) without a photo in static/img/: ${preview(orphanCredits)}`);
}
if (withPeople.length) console.log(`ℹ Photos with visible people (review them carefully): ${preview(withPeople)}`);
if (withBrands.length) console.log(`ℹ Photos with visible brands or logos: ${preview(withBrands)}`);
console.log(
	`✓ content/credits (${photoCount} photo(s), ${reviewedCount} with a reviewed credit${strict ? '; strict mode' : ''})`
);

console.log(errors ? `\n${errors} error(s)` : `\nAll good: ${total} entries.`);
process.exit(errors ? 1 : 0);
