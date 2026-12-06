# Theme card illustration prototype

The home page uses full-bleed watercolor backgrounds for Animals, Places, Objects,
Weather, Numbers, Colors, Food, Nature, Clothing and Adjectives.
The first nine illustrations were generated in ChatGPT for this project on
2026-12-02; Adjectives was generated on 2026-12-05. All use a restricted terracotta,
peach, sand and ivory palette.

| Theme | Generated original | Web asset |
| --- | --- | --- |
| Weather | Terracotta Raincloud in Warm Light.png | `static/img/themes/weather.webp` |
| Places | Terracotta French Village Square.png | `static/img/themes/places.webp` |
| Food | Terracotta French food still life.png | `static/img/themes/food.webp` |
| Animals | Elegant Terracotta Cat at Rest.png | `static/img/themes/animals.webp` |
| Objects | Terracotta Book, Mug, and House Key.png | `static/img/themes/objects.webp` |
| Numbers | Warm watercolor numerals 1, 2, 3.png | `static/img/themes/numbers.webp` |
| Colors | Warm terracotta palette and brush.png | `static/img/themes/colors.webp` |
| Nature | Terracotta Botanical Cluster with Wildflower.png | `static/img/themes/nature.webp` |
| Clothing | Terracotta sweater, scarf, and beret.png | `static/img/themes/clothing.webp` |
| Adjectives | Measured Terracotta Vases in Soft Peach.png | `static/img/themes/adjectives.webp` |

Nature uses the first botanical illustration, with leaves, a fern and a wildflower.
Adjectives uses the final soft-peach background version, with width guides spanning
the vases' widest diameters.

The originals are kept in the ignored `assets-src/themes/` directory. The optimized
WebP assets are 960 × 640, encoded with Sharp at quality 85. These are decorative
category illustrations, separate from the vocabulary-entry photos and their registry.

Cards keep the original 3:2 composition and put the translated name and live word
count at the lower left. A light gradient supports legibility without covering the
subject. Other categories use the same geometry with a quiet tinted surface and
text labels only; theme cards do not use emoji icons. The grid uses three columns on desktop, two below 800 px and
one below 480 px. Dark mode dims the artwork and uses a dark gradient behind text.

The illustration mapping lives in `src/routes/+page.svelte`; asset paths include
SvelteKit's base path, including GitHub Pages deployments under `/imagier`.
