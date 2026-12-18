// Server-side glyph rendering for the sloppy face: rest-state ink for the
// hero cells, single chars for inline text runs, and the favicon build.
// The type page, the home cards and the catalog all consume these — one
// compile path per shape.
import { makeLattice, makeLatticeCircles, compileChar, extentOf, CHAR_ROWS, R_MAX } from "./render.ts";
import specJson from "./spec.json";

const spec = specJson as Record<string, any>;

// compiled ink of one char at the rest lattice (R_MAX circles)
export function sloppyCharD(ch: string): string {
    const cols = extentOf(spec[ch]);
    const xs = makeLattice(cols, 0, 0, cols);
    const ys = makeLattice(CHAR_ROWS, 0, 0, CHAR_ROWS);
    const circles = makeLatticeCircles(xs, ys, R_MAX, 0);
    const { valid, ds } = compileChar(spec[ch], circles);
    if (!valid) throw new Error("sloppy glyph failed to compile: " + ch);
    return ds.join(" ");
}

// one char box for the hero plate: ink only — the construction (rules +
// circles) lives on the full-plate background sheet, which continues the
// same pitch rhythm through every vacant area
export function sloppyCharSvg(ch: string): string {
    return `<svg class="cell" viewBox="0 0 ${extentOf(spec[ch])} ${CHAR_ROWS}" preserveAspectRatio="xMidYMid meet"><path class="ink" d="${sloppyCharD(ch)}" fill-rule="evenodd"/></svg>`;
}

// single char inline in a mono text run — ink only, no construction grid
export function sloppyGlyphSvg(ch: string): string {
    return `<svg class="tglyph" viewBox="0 0 ${extentOf(spec[ch])} ${CHAR_ROWS}"><path class="ink" d="${sloppyCharD(ch)}" fill-rule="evenodd"/></svg>`;
}

// favicon ink: the glyph under the left-bottom bias (fat left + fat bottom
// circles) at the hero's rest radius
export function sloppyFaviconD(ch: string): string {
    const cols = extentOf(spec[ch]);
    const xs = makeLattice(cols, 1, 1, cols);
    const ys = makeLattice(CHAR_ROWS, -1, 1, CHAR_ROWS);
    const circles = makeLatticeCircles(xs, ys, R_MAX, 0);
    const { valid, ds } = compileChar(spec[ch], circles);
    if (!valid) throw new Error("favicon glyph failed to compile: " + ch);
    return ds.join(" ");
}
