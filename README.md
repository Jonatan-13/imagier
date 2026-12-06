# imagier

A free, personal French (A1–A2) vocabulary app: words with photos, audio, examples and search. Static site (SvelteKit + `adapter-static`) published on GitHub Pages. The interface is available in Spanish, English and French. For now it is for consultation only.

## Quick start

```bash
npm install
npm run validate     # validate content/ against the schemas
npm run dev          # http://localhost:5173
```

All commands and their options are documented in [docs/commands.md](docs/commands.md). The most used:

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `preview` | Development server, static build into `build/`, local preview of the build. |
| `npm run check` | Type-checks Svelte and TypeScript. |
| `npm run validate` | Validates vocabulary, UI texts and the credits registry (`-- --strict` for publishing rules). |
| `npm run test:schema` | Schema test cases. |
| `npm run audio` | Generates the audio with Google Cloud TTS (idempotent, asks for the API key). |
| `npm run images` | Optimizes vocabulary photos and theme card illustrations into WebP and creates draft credits for vocabulary photos. |
| `npm run changes` | Lists words added, modified or removed since a git ref. |
| `npm run verify:wiktionary` | Compares the entries with Wiktionnaire and lists the differences (by hand; see [docs/wiktionary.md](docs/wiktionary.md)). |

## Project layout

```
content/
  vocab/<theme>.json            vocabulary, one file per theme (source of truth)
  ui/{es,en,fr}.json            interface texts
  credits/images/<theme>.json   photo credits
  credits/tools.json            AI / speech tools and the terms reviewed
  audio-manifest.json           what audio was generated (idempotence)
  wiktionary-exceptions.json    differences with Wiktionnaire that were checked and accepted
  vocab.schema.json             JSON Schema for editor autocompletion (generated)
src/lib/schema/                 Zod schemas and the file path conventions
src/lib/server/vocab.ts         loads and validates content at build time, builds the search index
src/routes/                     home (/), theme (/t/<theme>), word (/w/<id>), search index
static/img/<theme>/             optimized photos (committed)
static/audio/<theme>/           generated audio (committed)
assets-src/<theme>/             original photos (git-ignored)
scripts/                        validate, audio, images, changes, tests
docs/                           documentation
```

## Documentation

- [docs/commands.md](docs/commands.md): every npm command and its options.
- [docs/content-format.md](docs/content-format.md): fields of the vocabulary JSON and the file naming conventions.
- [docs/credits.md](docs/credits.md): photo credits and tools registry, what is required locally and what is required to publish.
- [docs/wiktionary.md](docs/wiktionary.md): the check against Wiktionnaire: what it compares, how to read the report, the exceptions file.

## Content workflow

1. Add or edit entries in `content/vocab/<theme>.json`; run `npm run validate`.
2. Put original photos in `assets-src/<theme>/<id>-<n>.jpg` and run `npm run images`.
3. Complete the new draft entries in `content/credits/images/<theme>.json` and mark them `reviewed`.
4. Run `npm run audio` (requires a Google Cloud Text-to-Speech API key, asked on the console and never stored).
5. Run `npm run changes` to review what changed, then commit.

## Deployment

`.github/workflows/deploy.yml` validates, builds and publishes to GitHub Pages on every push to `main`. In the repository: *Settings → Pages → Source: GitHub Actions*. The workflow runs with `CI=true`, so credits are validated in strict mode: every photo in `static/img/` needs a complete, `reviewed` credit or the deployment fails.

## Planned work

- Verification of words against Wiktionnaire (gender, plural, feminine, participle, auxiliary, present) using its public API. The contact address required in the `User-Agent` will be read from the `WIKTIONARY_CONTACT` environment variable and never stored in the repository. The report will go to the console and to a git-ignored file; accepted discrepancies will be kept in a hand-edited exceptions file.
- Optionally a second, smaller image size (`SIZES` in `scripts/optimize-images.ts`).
- Tatoeba sentences are supported by the schema (`source: "tatoeba"`) but not used yet.

## License

- **Code:** MIT, see [LICENSE](LICENSE).
- **Original written content** (words, translations, definitions, example sentences, UI texts): CC BY 4.0, see [LICENSE-CONTENT](LICENSE-CONTENT).
- **Photos:** not covered by the project's licenses. Each one keeps the license of its source (Unsplash, Pexels or Pixabay); see [docs/credits.md](docs/credits.md) and the `/credits` page.
- **Audio:** not covered by CC BY. It is generated with Google Cloud Text-to-Speech and stays subject to its terms (it must not be used to train a competing speech model).
