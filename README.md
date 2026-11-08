# imagier

Vocabulario francés (A1-A2) con imágenes, audio y búsqueda. Sitio estático (SvelteKit + `adapter-static`) para GitHub Pages.

## Primeros pasos

```bash
npm install          # instala SvelteKit, Svelte, Vite, MiniSearch, Zod…
npm run validate     # valida los JSON de content/ con el esquema Zod
npm run dev          # servidor de desarrollo (http://localhost:5173)
```

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm run build` | Genera el sitio estático en `build/` (falla si el contenido es inválido) |
| `npm run preview` | Sirve `build/` localmente |
| `npm run check` | Revisa tipos de Svelte/TypeScript |
| `npm run validate:assets` | Además comprueba que existan las fotos y los audios |
| `npm run test:schema` | Casos de prueba del esquema |
| `npm run schema:export` | Regenera `content/vocab.schema.json` (autocompletado en VS Code) |

## Estructura

- `content/vocab/<tema>.json`: vocabulario (una fuente de verdad por tema).
- `content/ui/{es,en}.json`: textos de la interfaz.
- `src/lib/schema/`: esquema Zod y rutas de archivos por convención.
- `src/lib/server/vocab.ts`: carga y valida el contenido al compilar; construye el índice de búsqueda.
- `src/routes/`: inicio (`/`), tema (`/t/<tema>`), palabra (`/w/<id>`) e índice (`/search-index.json`).
- `static/img/<id>-<n>.webp` y `static/audio/<id>.slow.mp3`: fotos y audio (aún no existen; la interfaz muestra marcadores).

## Publicación

`.github/workflows/deploy.yml` valida, compila y publica en GitHub Pages al hacer push a `main`.
En el repositorio: *Settings → Pages → Source: GitHub Actions*.
