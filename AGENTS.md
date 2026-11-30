# Obese Type

A parametric blocky typeface, distilled from Figma typography experiments into
code. 36 glyphs (A–Z, 0–9), each ONE definition that renders on any grid.

## End product

Two pages:

1. **Landing page** — the idea, demonstrated. Words set in the type on screen,
   starting on a uniform grid. As the cursor moves, the grid shifts: moving left
   grows the left column (full width stays constant), same for up/down/right.
   The type swells toward the cursor side — "obese" in part of the word.
   Implementation shape: re-render the visible word's glyphs through
   `lib/render.js` with grid boundary lines recomputed from the cursor position
   each frame. The renderer already accepts arbitrary x/y boundary tables and is
   fast enough if glyph paths are cached per grid step (throttle cursor → grid
   updates, not per-pixel).

2. **Web app** — sliders controlling grid density (column/row boundaries),
   border radius (the two tokens), fill, and stroke; one or more glyphs shown
   as live preview. Same consumption path: mutate the grid tables / radius
   tokens, call `renderSvg`, display the SVG.

Both pages consume exactly two things: `work/extract/spec.json` (the 36 glyph
definitions + default grid tables) and `work/lib/render.js` (spec → SVG).
Nothing else ships.

## Core (necessary)

- `work/extract/spec.json` — THE artifact. `grids`: boundary tables for the
  three reference grids. `chars`: 36 definitions, grid-independent. Model:
  `{ adds: [{rect:{x0,x1,y0,y1}, corners:{tl,tr,br,bl}}], subs: [...] }`, rects
  in grid units 0–5 (fractions = mid-grid snaps), corner tokens `'S'`=30px /
  `'L'`=100px, renderer clamps radius to min(token, w/2, h/2) — Figma semantics.
- `work/lib/render.js` — the renderer. Char-agnostic and grid-agnostic is
  principle #1: no per-char or per-grid branching, ever. Computes the glyph
  region geometrically (x-scanline union of adds minus subs, exact interval
  arithmetic, kappa-bezier arcs) and emits ONE path — compositing several
  antialiased shapes (separate paths, mask over fill) multiplies coverages at
  shared edges and produces gray ghost hairlines at fractional display scales.
  Do not regress this to a mask or multi-path construction.
- Export order / char identity: file `Union-N.svg` (or `Union.svg` = 0) holds
  glyph `'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'[N]` — letters A–O, then digits
  interleaved. O and 0 are byte-identical glyphs in the source design.
- `chars/` — Figma exports, source of truth for verification. `chars-ref/` —
  grid boundary reference.

## Dev toolchain (kept, not shipped)

Used to extract, rebuild, and verify specs. Any spec or renderer change must
re-pass these.

- `work/lib/extract.js` + `svg-path.js` — decode a Figma path into arcs
  (corner/center/radius) and line coordinates (`outline()`).
- `work/lib/charlib.js` — per-char harness: render, pixel IoU (600×900 canvas),
  `compare` (cell diff + corner-arc report), `structure` (component/gap
  detection), `maskOf` (canvas raster of an SVG string).
- `work/lib/rebuild.js` — geometric reconstruction + verification gate
  `verify()`: pixel IoU, every original arc matched within 3px/2px, no lingering
  components, all edges on 0.5 multiples. Most chars pass fully; the rest carry
  documented proofs (see Known limits).
- `work/lib/raster.js` — playwright rasterizer (15px-cell mask).
- `work/tests/test-mirror.js` — mirror-consistency of the renderer across grid
  reflections (informational per-glyph rates vs asymmetric originals; exit code
  is the gate).
- `work/tests/test-arbitrary.js` — 900 renders over 25 degenerate grids:
  bounds, monotonicity, no ink outside canvas (curve bounds, 0.05px slack).
- `work/tests/test-crossgrid.js` — one definition across all three grids.
- `work/tests/ghost-check.js` — display-scale gray-pixel counts vs the Figma
  exports (renderer ghost-hairline regression check).
- `work/tests/test-arcs.js` — raster corner-square audit: every arc decoded from
  the original outline must have its corner square matched by rendered ink.
  Catches missing corner tokens the spec-derived arc check cannot see.

Edge rule (user directive): rect edges are integers or half-integers; a .5 is
legitimate ONLY as a true half-cell snap of the visible outline. Structural /
subtraction-motivated edges must be integers. Audited 2026-11-27: the 15
remaining .5 edges are all evidence-backed (probe-verified against the original
outlines — glyph bar/bowl bottoms at mid-grid, M/W arc apexes at x=2.5, Y stem
at x=1.5/3.5; C's are the only legal grid points between a clamp floor and a
fillet ceiling). Sole exception: glyph S — the original drawing itself has
off-grid edges (y≈285/615px, counter at x≈246px) with four arcs pinned there;
the spec reproduces them (iou 0.9998) because any legal-grid alternative drops
below the 0.998 bar.

## Archive (not active, kept for reference)

- `archive/lib/diffmap.js`, `archive/lib/iou.js`, `archive/lib/make-sheet.js` —
  scoring + specimen-page generators for `work/sheet.html`. Needed only if the
  old demo page must be regenerated.

## Temporary (replace when the two pages exist)

- `work/sheet.html` — current eyeball/demo page (static; regenerate via
  `archive/lib/make-sheet.js` if ever needed). Not part of the end product.

## Throwaway (historical diagnostics)

- `work/inspect/` — screenshots, crops, and analysis from the visual-debugging
  rounds. Re-generate with `tests/sheet-cells.js` / `tests/crops.js` if needed.
- `work/tests/dom-vs-canvas.js`, `render-ref.js` — one-off debugging harnesses
  (DOM-vs-canvas rasterization divergence, reference mask renderer).

## Known limits (accepted, documented)

- Glyphs 1, Q, V sit just under the strict gate (IoU 0.9989–0.9994): their
  Figma originals contain group-level corner rounding (concave junction fillets,
  e.g. r=20 / r=100-on-a-180px-tall-block) that two radius tokens on 0.5-grid
  rects cannot express. Proofs in the rebuild round notes. Fix, if ever wanted:
  a small char-agnostic renderer addition that rounds the union's concave
  corners.
- Glyphs A and C on the ABC grids diverge from the uniform definition: the
  designer hand-retuned cell cuts per grid (cuts land on different grid cells).
  Accepted — one definition per char is principle #1.
- Digit 1 has ~190px² of extra ink at the flag's bottom-left corner square,
  same inexpressible-fillet class.

## Working rules

- Never modify the renderer to special-case a char or a grid (principle #1).
- Never add a third radius token or per-grid spec overrides without explicit
  user direction.
- Verification gates for any renderer/spec change: all 36 chars through
  `rebuild.verify` and `tests/test-arcs.js`, the three test suites, and
  `ghost-check` for anything that touches how edges render.
- Run everything from `work/` (node; playwright + system chrome installed).
