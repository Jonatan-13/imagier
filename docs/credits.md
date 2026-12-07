# Credits registry

Every photo published on the site needs a credit entry recording where it came from and under which license. This registry lives in `content/credits/` and is checked by `npm run validate`.

```
content/credits/
├── images/<theme>.json   one file per vocabulary theme, one entry per photo
├── images/themes.json   theme card illustrations, keyed by theme ID
└── tools.json            AI / speech tools used and the version of their terms that was reviewed
```

## Local work vs publishing

| | Local (`npm run validate`) | Publishing (`--strict` or `CI=true`) |
|---|---|---|
| Wrong shape / unknown field / bad value | error | error |
| `status: "reviewed"` with a required field missing | error | error |
| Key that matches no vocabulary entry, or sits in the wrong theme file | error | error |
| `toolTermsRef` that is not in `tools.json`; duplicate tool ids | error | error |
| Photo in `static/img/` without a `reviewed` credit | **warning** | **error** |
| Credit entry without a photo in `static/img/` | warning | warning |
| Tool terms reviewed more than 12 months ago | warning | warning |
| `hasPeople` or `hasBrands` is `true` | info line | info line |

If there are no photos in `static/img/`, no credit is required at all. So you can work locally with draft entries and only need complete data before a photo goes to the public site.

## Photo entries: `content/credits/images/<theme>.json`

```json
{
	"theme": "objects",
	"images": {
		"bouteille-1": {
			"status": "reviewed",
			"origin": "stock",
			"source": "unsplash",
			"author": "Jane Doe",
			"authorUrl": "https://unsplash.com/@janedoe",
			"url": "https://unsplash.com/photos/abc123",
			"hasPeople": false,
			"hasBrands": false
		}
	}
}
```

The key is `<id>-<n>`, the same name as the photo (`bouteille-1` ↔ `static/img/objects/bouteille-1.webp`).

### Common fields

| Field | Required | Meaning |
|---|---|---|
| `status` | always | `draft` = created by `npm run images`, still to complete. `reviewed` = data checked. |
| `origin` | always | `stock` (free photo bank) or `ai` (AI-generated). |
| `hasPeople` | to be `reviewed` | `true`/`false`: are recognizable people visible? |
| `hasBrands` | to be `reviewed` | `true`/`false`: are brands or logos visible? |

While `status` is `draft`, only `status` and `origin` are needed. Every field below is required **only when `status` is `reviewed`**, unless marked optional.

### `origin: "stock"`

| Field | Required when reviewed | Meaning |
|---|---|---|
| `source` | yes | `unsplash`, `pexels` or `pixabay`. License, license URL and attribution rule are derived from it, you never write them. |
| `author` | yes | Author name as shown on the source site. |
| `url` | yes | Page of the photo on the source site. |
| `authorUrl` | no | Author profile. |

### `origin: "ai"`

| Field | Required when reviewed | Meaning |
|---|---|---|
| `toolTermsRef` | yes | `id` of the tool in `tools.json`. |
| `model` | yes | Model name/version used. |
| `date` | yes | Generation date, `YYYY-MM-DD`. |
| `prompt` | if no `promptSummary` | Verbatim prompt used to generate the image. |
| `promptSummary` | if no `prompt` | A paraphrase of the generation request, including the edits that produced the selected image. |

Use `promptSummary` when the image came from a conversation or the exact prompt is
unavailable. Base the summary on the generation requests and the selected result.
Both fields are public in the repository, so omit private details from summaries.

### Photo sources and licenses

| `source` | License | Commercial use | Modify | Attribution |
|---|---|---|---|---|
| `unsplash` | [Unsplash License](https://unsplash.com/license) | yes | yes | not required (appreciated) |
| `pexels` | [Pexels License](https://www.pexels.com/license/) | yes | yes | not required (appreciated) |
| `pixabay` | [Pixabay Content License](https://pixabay.com/en/service/license/) | yes | yes | not required (appreciated) |

These are the services' own licenses, not Creative Commons. Common restrictions: do not resell or redistribute the photos on their own or build a competing photo library; be careful with recognizable people and brands (that is what `hasPeople` / `hasBrands` are for). Creative Commons sources are not supported for now. This is not legal advice; re-read the license on the photo's page when in doubt.

## Theme card illustrations

`content/credits/images/themes.json` stores illustration credits under their theme
IDs, such as `animals` for `static/img/themes/animals.webp`. Validation checks the
entry structure and tool references. The publishing requirement for reviewed credits
applies to vocabulary photos.

## Tools: `content/credits/tools.json`

Describes the AI image and speech tools used to generate content and records their reviewed terms.

| Field | Meaning |
|---|---|
| `id` | Referenced by `toolTermsRef` in photo credits. Include the month, for example `google-cloud-tts-2026-11`. |
| `name` | Tool name. |
| `kind` | `audio` or `image`. |
| `model` | One model, voice or setting as a string, or several as a list (optional). |
| `plan` | Plan used (free, paid…). |
| `termsReviewedAt` | Date the terms were read, `YYYY-MM-DD`. |
| `termsUrls` | Pages of the terms that were read. |
| `allowedUse` | What the terms allow you to do with the output. |
| `ownership` | Who owns the output. |
| `restrictions` | Restrictions that matter for this project (optional). |

When terms change or you switch plan, add a **new** entry with a new id (and keep the old one while photos still reference it). `npm run validate` warns when `termsReviewedAt` is more than 12 months old; re-read the terms and update the date.

## Workflow for a new photo

1. Put the original in `assets-src/<theme>/<id>-<n>.<ext>`.
2. Run `npm run images`. It creates `static/img/<theme>/<id>-<n>.webp` and a draft entry in `content/credits/images/<theme>.json`.
3. Fill in `source`, `author`, `url` (and optionally `authorUrl`), answer `hasPeople` and `hasBrands`, and set `"status": "reviewed"`.
4. Run `npm run validate` (add `-- --strict` to simulate publishing). Fix what it reports.
5. Commit the WebP and the credits file.

## Planned

- A public `/credits` page generated from this registry.
- A visible mark for AI-generated images.
