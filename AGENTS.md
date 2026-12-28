# weird-type

Experimental typefaces. Each type lives under `src/type/<name>/` (spec +
renderer + type-specific components) with a page at `/type/<name>/`; a home
page comes later. No home page yet.

## Obese

A parametric blocky typeface, distilled from Figma typography experiments into
code. 36 glyphs (A–Z, 0–9), each ONE definition that renders on any grid.

One page at `/type/obese/` (`src/pages/type/obese/index.astro` +
`src/type/obese/components/GlyphPlayground.astro`): a hero plate with
"OBESE TYPE" on a cursor-reactive grid — the grid's boundary tables are
recomputed from the cursor each frame (quadratic progression, quantized with
hysteresis to avoid flicker) and the glyphs re-render live — plus draggable
spec cards and a glyph playground (all 36 glyphs, sliders for col/row density
and the S/L radii). The hero scene (progression, pose cache, ink/hairline
re-render, cursor binding) lives in `src/type/obese/work/scene.ts` and is
shared with the home plate card — the card passes the same engine a smaller
`xMax` and a scripted round instead of the cursor. The plate markup itself
(hero 4×7 and card 1×5) renders through
`src/type/obese/components/ObesePlate.astro`, and the home card is
`components/PlateCard.astro`.

Every type keeps the same interface: `work/scene.ts` (the client engine,
shared by its hero page and home card), `work/ssr.ts` (server-side glyph
helpers), `components/<Name>Plate.astro` (the plate markup both surfaces
render through) and `components/PlateCard.astro` (the home index card).
Keep new types on this shape.

## Layout model

Sections choose between two widths: contained (wrap in `components/ui/Container.astro`,
max `--size-container`) or full-bleed (span the window, inset by
`--spacing-component`). Header, footer and `CenterBand` are always full-bleed;
per-type pages decide for their own sections (hero plates are full-bleed,
playground and specimen layout are contained today). Full-bleed sections frame
themselves with full-width top/bottom rules; a contained section closes with
its own bottom rule except where a full-bleed section follows — that section's
full-width top rule takes over, so two rules never stack.

## Core (necessary)

- `src/type/obese/work/spec.json` — THE artifact. `grids`: boundary tables for the
  reference grids. `chars`: 36 definitions, grid-independent,
  ADDS-ONLY, pure tokens. Model: `{ adds: [{rect:{x0,x1,y0,y1}, corners:{tl,tr,br,bl}}] }`,
  rects in grid units 0–5 (fractions = mid-grid snaps), corner tokens
  `'L'` = local token (default 100px) / `'S'` = small token (default 30px).
  The definitions were decoded from the designer's own Figma decomposition
  export; T, I, J and Y carry the designer's later Figma revisions. The spec is
  the current design — don't "correct" it against old exports. Sole off-grid
  edges: glyph S (see Edge rule).
- `src/type/obese/work/render.ts` — the renderer. Char-agnostic and grid-agnostic is
  principle #1: no per-char or per-grid branching, ever. Two-stage rounding,
  mirroring Figma:
  1. *Stage 1 (local)*: every tokened corner of every add gets its token
     radius, pairwise-clamped among the tokened corners of the same shape
     (Figma clamp semantics: corners sharing an edge scale together when
     their sum exceeds the edge; tokenless corners don't constrain).
  2. *Stage 2 (global)*: after merging the cut shapes, every remaining sharp
     convex corner of the union outline gets `r = min(S, sharpLen/2, ...)`,
     with stage-1 arc extents consumed from segment far ends (Figma fit
     math: Y's junction fillet 30 = 180px segment minus the 150px arc beside
     it); concave corners get fillets the same way. Stage-2 radii cap
     against the SHARP-union segment lengths, not the post-cut ones.
  The stage-1 ink outline is recovered analytically: each piece is a rounded
  rect (a tokened corner IS its notch disc), all piece edges are intersected
  pairwise into a planar arrangement, sub-segments are union-classified by an
  exact point-in-pieces test (inside rect AND inside every notch disc), and
  boundary sub-segments walk into loops with ink on the right (junction
  pairing gated by connected-piece components, then right-turn -> straight ->
  non-reverse). Emitted as ONE path — compositing several antialiased shapes
  (separate paths, mask over fill) multiplies coverages at shared edges and
  produces gray ghost hairlines at fractional display scales. Do not regress
  this to a mask or multi-path construction, and do not reintroduce per-cell
  raster tracing.
  API: `renderSvg(charSpec, ux, uy, radii = {S, L})`, `RADII`.
- Coincident corners: overlapping decomposition pieces can share one visual
  corner. The renderer unifies them to the max radius (one corner, one disc)
  and drops the inkless slivers that a unified disc can leave when it
  outgrows its piece — do not remove that cleanup; it is what keeps stretched
  grids free of white slivers and wall fragments.

Edge rule (user directive): rect edges are integers or half-integers; a .5 is
legitimate ONLY as a true half-cell snap of the visible outline. Structural /
subtraction-motivated edges must be integers. Sole exception: glyph S — the
original drawing itself has off-grid edges (rect edges x1=2.05, y0=3.4056,
y1=1.5944 in the spec) with arcs pinned there.

## Preview images

Per type: og image + README gif. The og image is a Playwright screenshot of
the built page, dark theme, no cursor in the frame: viewport 1536×864 at
deviceScaleFactor 1.25 (true 125% zoom, 1920×1080 output), saved to
`public/<type>-preview.png` and wired as the Layout `image` prop. Never
extract the og frame from a gif export — gif captures carry the cursor. The
README preview is a live capture gif at `public/<type>-preview.gif` (one
capture serves the README and the home catalog).

## Working rules

- Never modify the renderer to special-case a char or a grid (principle #1).
- Never add a third radius token or per-grid spec overrides without explicit
  user direction.
- `scratch/` is gitignored; the old IoU gates and test harness were deleted
  (2026-12) — there is no automated verification left; verify changes by eye
  on the pages.
