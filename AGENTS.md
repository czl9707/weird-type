# weird-type

Experimental typefaces. Each type lives under `src/type/<name>/` (spec +
renderer + type-specific components) with its pages at `/type/<name>/`.
There is no home page yet.

## Obese

A parametric blocky typeface, distilled from Figma typography experiments into
code. 36 glyphs (A–Z, 0–9), each ONE definition that renders on any grid.

## End product

Two pages, both under `/type/obese/`:

1. **Landing page** — the idea, demonstrated. Words set in the type on screen,
   starting on a uniform grid. As the cursor moves, the grid shifts: moving left
   grows the left column (full width stays constant), same for up/down/right.
   The type swells toward the cursor side — "obese" in part of the word.
   Implementation shape: re-render the visible word's glyphs through
   `src/type/obese/work/render.js` with grid boundary lines recomputed from the
   cursor position each frame. The renderer already accepts arbitrary x/y
   boundary tables and is fast enough if glyph paths are cached per grid step
   (throttle cursor → grid updates, not per-pixel).

2. **Web app** — sliders controlling grid density (column/row boundaries),
   border radius (the two tokens), fill, and stroke; one or more glyphs shown
   as live preview. Same consumption path: mutate the grid tables / radius
   tokens, call `renderSvg`, display the SVG.

Both pages consume exactly two things: `src/type/obese/work/spec.json` (the 36
glyph definitions + default grid tables) and `src/type/obese/work/render.js`
(spec → SVG). Nothing else ships.

## Core (necessary)

- `src/type/obese/work/spec.json` — THE artifact. `grids`: boundary tables for the
  three reference grids. `chars`: 36 definitions, grid-independent,
  ADDS-ONLY, pure tokens. Model: `{ adds: [{rect:{x0,x1,y0,y1}, corners:{tl,tr,br,bl}}] }`,
  rects in grid units 0–5 (fractions = mid-grid snaps), corner tokens
  `'L'` = local token (default 100px) / `'S'` = small token (default 30px).
  The definitions are decoded from the designer's own decomposition export
  `Breakdown.svg` (kept next to it on the designer's machine; the decoder
  lives in gitignored `scratch/decode-breakdown.js`; glyph order there is
  A–Z then 1–9, 0 last). The designer has since hand-changed T, I and J in
  Figma (stems widened to 1.5–3.5; J's hook to 3.5) — the spec carries the
  NEW design. Sole off-grid edges: glyph S (see Edge rule).
- `src/type/obese/work/render.js` — the renderer. Char-agnostic and grid-agnostic is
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
  API: `renderSvg(charSpec, ux, uy, radii = {S, L})`, `RADII`, `makeMapper`,
  `resolveShape`.
- `src/pages/type/obese/prototype/spec-pieces.astro` — throwaway spec inspector
  (stage-1-only pieces over the union), the surface for tuning spec pieces
  against the designer's intent.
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

## Working rules

- Never modify the renderer to special-case a char or a grid (principle #1).
- Never add a third radius token or per-grid spec overrides without explicit
  user direction.
- `scratch/` is gitignored; the ref exports the old IoU gates compared
  against were deleted (2026-12), along with the test harness — there is no
  automated verification left; verify changes by eye on the pages and the
  spec inspector.
