# Wiktionnaire check

`npm run verify:wiktionary` compares the entries of `content/vocab/` with [Wiktionnaire](https://fr.wiktionary.org) (the French Wiktionary) and lists the differences, so that the batch review of the entries is faster. It only **reads**: it never changes the vocabulary. It is run by hand; it is not part of the deployment.

Wiktionnaire is consulted, not copied: the pages are kept only in a local cache that git ignores, and nothing from them is written to the repository.

## What is compared

| Entry | Fields |
|---|---|
| noun | `gender`, `plural`, `feminine.word`, `feminine.plural` (only if the entry has a `feminine`) |
| noun phrase (`nounPhrase`) | `grammar.gender`, `grammar.plural` (only singular phrases) |
| adjective | `forms.f`, `forms.mp`, `forms.fp` |
| verb | `participle`, `auxiliary`, `present.je` … `present.ils` |

Fixed phrases (`il pleut`, `à bientôt`) have nothing to compare and are skipped.

## Running it

It needs network access to fr.wiktionary.org and `WIKTIONARY_CONTACT` (an email or a URL). Wikimedia asks API clients to identify themselves; the value is only sent in the `User-Agent` header, and the script never writes it to a file.

Put it in a `.env` file in the project root (copy `.env.example` to `.env` and fill it in). `.env` is in `.gitignore`, so your contact never ends up in this public repository:

```
WIKTIONARY_CONTACT=you@example.com
```

A variable set in the environment takes priority over the file. In PowerShell (valid for that window only):

```powershell
$env:WIKTIONARY_CONTACT = "you@example.com"
npm run verify:wiktionary
```

| Option | Effect |
|---|---|
| *(none)* | Checks every entry. |
| `--theme=<theme>` | Only that theme. |
| `--id=<id>` | Only that entry. |
| `--offline` | Uses only the cache: no requests, no `WIKTIONARY_CONTACT` needed. |
| `--refresh` | Fetches the pages again, ignoring the cache. |
| `--verbose` | Also prints the fields that are fine, and all the "could not verify" lines. |
| `--show=<title>` | Prints the cached French section of a Wiktionnaire page (to see why a field could not be verified). |

The exit code is `0` even when there are differences: they are advice, not errors. It is `1` only when the run itself failed (invalid content, network failure, a bad option).

Requests are polite: up to 20 pages per request, at least 1.5 s between requests, retries with backoff when the server is busy. Pages are cached (conjugation pages as one short line, the first person of the passé composé), so a second run is instant; use `--refresh` to look at Wiktionnaire again. The first complete run fetches roughly 200 pages in about 15 requests and takes around a minute.

## Reading the result

Every field ends with one of these answers:

| Answer | Meaning |
|---|---|
| ok | Wiktionnaire agrees (only printed with `--verbose`). |
| **check this** | Wiktionnaire disagrees, or has no page for the form you wrote. Look at it: Wiktionnaire can be wrong too, and a deliberate difference can be accepted (below). |
| **could not verify** | The check could not decide: no page for the word, a page shape it does not understand, or the form is the same word as the dictionary form. It says nothing about the entry. |
| accepted | A difference or unverifiable field that you listed in the exceptions file. |

The console shows the "check this" lines, the first 40 "could not verify" lines and a summary. The **full report** is `.cache/wiktionary-report.txt` (git-ignored). It also lists the `{{fr-…}}` inflection templates that the check does not understand yet.

## How a field is checked

- **Gender**: the gender templates (`{{m}}`, `{{f}}`, `{{mf}}`) of the headword line of the noun section.
- **Plural of nouns and forms of adjectives**: first from the inflection template of the word's page when it is a template the script knows (`{{fr-rég}}`, `-x`, `-al`, `{{fr-inv}}`, and for nouns also `{{fr-accord-mf}}`; for adjectives `{{fr-accord-rég}}`, `-cons`, `-mf`, `-mixte`, `-eux`, `-eau`, `-al`, `-el`, `-en`, `-er`). If that does not settle it, from the page of the form itself: it must exist and say it is that form of the word (for example `chevaux`: "pluriel de cheval").
- **Feminine of nouns**: the feminine equivalents the masculine page lists (`{{équiv-pour}}`), or else a page for the feminine form that links to the masculine word.
- **Participle and present of verbs**: the page of each form must exist and say it is that form of the verb ("participe passé de manger", "première personne du pluriel de l'indicatif présent de manger").
- **Auxiliary**: the conjugation page (`Conjugaison:français/<verb>`). That page only holds a template call, so the command asks the API to expand it and keeps just the first person of the passé composé (`je suis allé`, `j'ai parlé`); the auxiliary is read from that. If the line cannot be read, the field is "could not verify".

## Accepting differences: `content/wiktionary-exceptions.json`

Edited by hand. Each exception names the entry, the field (as the report prints it), the value the entry has **now**, and why it is fine:

```json
{
	"exceptions": [
		{
			"id": "cheval",
			"field": "plural",
			"value": "chevaux",
			"note": "Checked by hand: correct, Wiktionnaire page is incomplete."
		}
	]
}
```

If the entry's value changes, the exception stops applying and the field is checked again. A full run warns about exceptions that matched nothing. The file is validated with `src/lib/schema/wiktionary.ts`; it holds only your own ids and values, nothing copied from Wiktionnaire.

## Files

| File | What |
|---|---|
| `scripts/verify-wiktionary.ts` | The command: fetching, cache, exceptions, report. |
| `scripts/wiktionary-check.ts` | The rules per type of entry (pure logic, no network). |
| `scripts/wiktionary-parse.ts` | Reading Wiktionnaire wikitext (templates, sections, forms). |
| `scripts/test-wiktionary.ts` | `npm run test:wiktionary`: tests with invented wikitext. |
| `src/lib/schema/wiktionary.ts` | Zod schema of the exceptions file. |
| `.cache/wiktionary/pages.json` | Cache of the French sections fetched (git-ignored). |
| `.cache/wiktionary-report.txt` | Report of the last run (git-ignored). |

## Limits and extending it

Wiktionnaire pages are written by many people with many templates, so the reading is deliberately cautious: when it does not understand a page it answers "could not verify" instead of guessing. After a real run, the report lists the inflection templates it did not understand; supporting one means adding it to `expectedNounPlurals` or `expectedAdjectiveForms` in `scripts/wiktionary-parse.ts` and a test case with the same shape in `scripts/test-wiktionary.ts`. The tests use short wikitext samples modelled on real pages (`oiseau`, `hôpital`, `cheval`, `grand`, `aller`, `parler`), so they check the logic, not every real page.
