# weird-type

Experimental typefaces on the web. Each type lives under `src/type/<name>/`
as a spec + renderer pair, with its own page at `/type/<name>/`.

## Types

Each type ships with a preview captured from its live page.

### Obese

A parametric blocky typeface, 36 glyphs (A–Z, 0–9), one definition each,
rendered on any grid. See `/type/obese/`.

![Obese preview](assets/obese-preview.gif)

## Develop

```sh
npm run dev      # dev server
npm run build    # static build to dist/
npm run deploy   # build + wrangler deploy
```

The type pages are plain Astro + a small dependency-free renderer
(`src/type/<name>/work/render.js`) that turns each glyph's spec into one SVG
path. See `AGENTS.md` for the design constraints.
