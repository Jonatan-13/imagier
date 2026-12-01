# Content format

Vocabulary lives in `content/vocab/<theme>.json`, one file per theme. The schema is strict (Zod, `src/lib/schema/vocab.ts`): unknown fields are errors. `npm run validate` and `npm run build` check it. For autocompletion in VS Code, each file starts with `"$schema": "../vocab.schema.json"` (regenerate that schema with `npm run schema:export`).

Themes: `animals`, `places`, `objects`, `people`, `actions`, `adjectives`, `weather`, `numbers`, `courtesy`, `colors`, `food`, `nature`, `clothing`. Levels: `a1`, `a2`.

```json
{
	"$schema": "../vocab.schema.json",
	"theme": "weather",
	"entries": [ { "...": "..." } ]
}
```

## Fields common to every entry

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Lowercase letters, digits and hyphens, no accents (`chat`, `lunettes-de-soleil`). Unique. Used in URLs and file names. |
| `type` | yes | `noun`, `verb`, `adjective`, `numeral` or `phrase`. |
| `level` | yes | `a1` or `a2`. |
| `theme` | yes | Must match the file it is in. |
| `status` | yes | `draft` or `reviewed`. |
| `word` | yes | The French word (infinitive for verbs, masculine singular for adjectives). |
| `translations` | yes | `{ "es", "en" }`. |
| `definitions` | yes | `{ "fr", "es", "en" }`. |
| `synonyms`, `antonyms` | no | Arrays of strings (default empty). |
| `images` | yes, at least 1 | Array of `{ "alt": { "es", "en" } }`. The n-th item is the file `static/img/<theme>/<id>-<n>.webp`. |
| `examples` | yes, at least 1 | Array of `{ "fr", "es", "en", "source", "status", "tatoebaId"? }`. `source` is `ai`, `manual` or `tatoeba` (Tatoeba is not used yet). The n-th example has audio `static/audio/<theme>/<id>.ex<n>.slow.mp3`. |

## Per type

### `noun`

| Field | Required | Notes |
|---|---|---|
| `gender` | yes | `m`, `f` or `mf` (common gender, such as *un élève / une élève*). |
| `article` | for `m` / `f` | `le`, `la` or `l'`. Not allowed for `mf`. |
| `articles` | for `mf` | `[masculine, feminine]`, for example `["le", "la"]`. |
| `plural` | yes | |
| `feminine` | no | Only for masculine nouns with their own feminine form: `{ "word", "article", "plural" }` (*chat* / *chatte*). Gets its own audio. |

### `verb`

| Field | Required | Notes |
|---|---|---|
| `group` | yes | `1`, `2` or `3`. |
| `auxiliary` | yes | `avoir` or `être`. |
| `participle` | yes | Past participle. |
| `reflexive` | no | `true` for pronominal verbs. |
| `present` | yes | `{ je, tu, il, nous, vous, ils }` without pronoun (the app adds *je / j'*). Futur proche and passé composé are built by the app. |

### `adjective`

| Field | Required | Notes |
|---|---|---|
| `forms` | yes | `{ m, f, mp, fp }`. |

### `phrase`


| Field | Required | Notes |
|---|---|---|
| `grammar` | yes | `{ "kind": "fixed" }` for invariable expressions (*à bientôt*), or a noun phrase: `{ "kind": "nounPhrase", "gender", "number", "article", "plural"? }`. Singular noun phrases need `plural`; plural ones must not have it and use the article `les`. |

### `numeral`

| Field | Required | Notes |
|---|---|---|
| `value` | yes | Nonnegative integer represented by a cardinal numeral. |

## Files derived by convention

Nothing in the JSON points to files; paths are derived from `theme` and `id`:

| Asset | Path |
|---|---|
| Photo n | `static/img/<theme>/<id>-<n>.webp` |
| Word audio | `static/audio/<theme>/<id>.slow.mp3` |
| Example n audio | `static/audio/<theme>/<id>.ex<n>.slow.mp3` |
| Feminine form audio | `static/audio/<theme>/<slug of feminine word>.slow.mp3` |
| Original photo (git-ignored) | `assets-src/<theme>/<id>-<n>.<ext>` |

See [commands.md](commands.md) for the scripts that produce them and [credits.md](credits.md) for photo credits.

## UI texts

`content/ui/es.json`, `en.json` and `fr.json` hold the interface texts. `npm run validate` requires `es.json` and `en.json` to have exactly the same keys and a visible name for every theme.
