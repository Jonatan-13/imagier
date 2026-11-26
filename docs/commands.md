# Commands

All commands are npm scripts. Run them from the project root. Extra options go after `--`:

```bash
npm run audio -- --dry-run
```

Console messages of the scripts are currently in Spanish (except `verify:wiktionary`, which is in English).

## Development

| Command | What it does |
|---|---|
| `npm run dev` | Development server (http://localhost:5173). |
| `npm run build` | Builds the static site into `build/`. Fails if any content JSON is invalid. |
| `npm run preview` | Serves `build/` locally. |
| `npm run check` | Type-checks Svelte and TypeScript (`svelte-check`). |
| `npm run typecheck` | Type-checks the scripts in `scripts/` (`tsconfig.scripts.json`). |
| `npm run test:schema` | Runs the test cases of the vocabulary and credits schemas. |
| `npm run test:wiktionary` | Runs the tests of the Wiktionnaire check (no network). |
| `npm run schema:export` | Regenerates `content/vocab.schema.json` (autocompletion in VS Code). Run it after changing `src/lib/schema/vocab.ts`. |

## `npm run validate`

Validates everything under `content/`:

- every `content/vocab/<theme>.json` against the Zod schema;
- `content/ui/es.json`, `en.json` and `fr.json` have the same keys, and every theme has a visible name;
- the credits registry (`content/credits/`), see [credits.md](credits.md).

| Option | Effect |
|---|---|
| `--assets` | Also checks that the photo and audio files expected by each entry exist (`npm run validate:assets` is the same thing). |
| `--strict` | Credits completeness problems become **errors** instead of warnings. |
| `CI=true` (environment variable) | Same as `--strict`. GitHub Actions sets it automatically, so the deployment fails if a published photo lacks complete credits. |

Exit code is `1` if there is any error, `0` otherwise (warnings do not fail it).

## `npm run audio`

Generates the MP3 audio of every word and example with Google Cloud Text-to-Speech
(voice `fr-FR-Neural2-F`, speaking rate `0.75`).

| Option | Effect |
|---|---|
| *(none)* | Generates only what is missing or changed. |
| `--dry-run` | Lists what would be generated. Does not ask for the key and does not call Google. |
| `--theme=<theme>` | Only that theme (for example `--theme=animals`). |
| `--force` | Regenerates everything, ignoring the manifest (it spends quota characters). |

Details:

- **API key.** It is asked on the console without echo, only when something is pending, and it is kept in memory only. It is never written to any file and is sent in an HTTP header, not in the URL.
- **Output.** `static/audio/<theme>/<name>.slow.mp3`, where `<name>` is `<id>`, `<id>.ex<n>` for the n-th example, or the slug of the feminine word (`chatte`).
- **Spoken text.** Nouns and noun phrases are spoken with their article (`le chat`, `l'école`); common-gender nouns use the article only if both are equal. Verbs, adjectives and fixed phrases are spoken bare. Examples use the `fr` sentence.
- **Idempotence.** `content/audio-manifest.json` stores a hash of voice + speed + text for each file:

  ```json
  {
  	"voice": "fr-FR-Neural2-F",
  	"speakingRate": 0.75,
  	"files": {
  		"weather": {
  			"il-pleut": { "text": "il pleut", "hash": "3100169b5bdfaa50" },
  			"il-pleut.ex1": { "text": "Il pleut, prends ton parapluie.", "hash": "498e301fd9a35b35" }
  		}
  	}
  }
  ```

  A file is regenerated when its MP3 is missing or its hash changed (text, voice or speed). The manifest is saved after every file, so an interrupted run loses nothing. The older flat format (`"theme/name": {...}`) is still read and converted on the next save.
- **Orphans.** MP3 files that no longer belong to any entry are only reported, never deleted.
- **Free tier.** The script warns if a run would exceed 1,000,000 characters (Neural2 monthly free quota).
- **Errors.** Rate limits and server errors are retried with backoff. A 400/401/403 stops the run (bad key or no permission). Exit code `1` if any file failed.

## `npm run images`

Converts original photos to optimized WebP. Originals live outside git.

```
assets-src/<theme>/<id>-<n>.jpg     originals (git-ignored)
static/img/<theme>/<id>-<n>.webp    optimized (committed)
```

| Option | Effect |
|---|---|
| *(none)* | Processes only new or modified originals. |
| `--theme=<theme>` | Only that theme. |
| `--force` | Redoes everything. |
| `--missing` | Also lists entries that have no original photo yet. |

Details:

- **Naming.** `<id>-<n>` with `n` starting at 1 (`chat-1.jpg`, `chat-2.png`). Accepted extensions: jpg, jpeg, png, webp, avif, tif, tiff. The id must exist in `content/vocab/` and the file must be in the folder of the entry's theme; otherwise it is reported as a problem.
- **Processing.** Resized to 1200 px wide (never enlarged), WebP quality 80, EXIF orientation applied, all other metadata (including GPS) removed.
- **Idempotence.** A photo is skipped if its WebP exists and is newer than the original.
- **Extra sizes.** `SIZES` in `scripts/optimize-images.ts` can get a second entry, for example `{ suffix: '-thumb', width: 400 }`, which produces `chat-1-thumb.webp`. Not enabled yet.
- **Credits.** For every optimized photo without an entry in `content/credits/images/<theme>.json`, an empty draft entry is created (`{ "status": "draft", "origin": "stock" }`). You complete it afterwards, see [credits.md](credits.md). The command validates nothing about the credits.
- Exit code `1` if any problem was reported.

## `npm run changes`

Shows which words were added, modified or removed in `content/vocab/`, using git. It only reads; it changes nothing.

| Usage | Compares |
|---|---|
| `npm run changes` | `HEAD` (last commit) with your working folder. |
| `npm run changes -- <ref>` | `<ref>` (commit, branch or tag) with your working folder. |
| `npm run changes -- <ref1> <ref2>` | Two commits. |

Example refs: `HEAD~3`, `main`, `a1b2c3d`. List commits with `git log --oneline`. For modified words it also lists the fields that changed (for example `plural`, `examples[1].fr`).

## `npm run verify:wiktionary`

Compares the entries with Wiktionnaire (gender, plural, feminine, past participle, auxiliary, present of verbs, adjective forms) and reports the differences. It only reads; it changes nothing. Run it by hand: it needs network access and `WIKTIONARY_CONTACT` (in a git-ignored `.env` file, see `.env.example`, or as an environment variable).

| Option | Effect |
|---|---|
| `--theme=<theme>` / `--id=<id>` | Only that theme / entry. |
| `--offline` | Uses only the cache. |
| `--refresh` | Fetches the pages again. |
| `--verbose` | Also prints the fields that are fine. |
| `--show=<title>` | Prints the cached French section of a page. |

The full report goes to `.cache/wiktionary-report.txt` (git-ignored). Differences you accept go in `content/wiktionary-exceptions.json`. All the details are in [wiktionary.md](wiktionary.md).
