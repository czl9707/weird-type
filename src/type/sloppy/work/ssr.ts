import { makeLattice, makeLatticeCircles, compileChar, extentOf, CHAR_ROWS, R_MAX } from "./render.ts";
import specJson from "./spec.json";

const spec = specJson as Record<string, any>;

export function sloppyCharD(ch: string): string {
    const cols = extentOf(spec[ch]);
    const xs = makeLattice(cols, 0, 0, cols);
    const ys = makeLattice(CHAR_ROWS, 0, 0, CHAR_ROWS);
    const circles = makeLatticeCircles(xs, ys, R_MAX, 0);
    const { valid, ds } = compileChar(spec[ch], circles);
    if (!valid) throw new Error("sloppy glyph failed to compile: " + ch);
    return ds.join(" ");
}

// ink only: the rules and circles live on the plate's background sheet
export function sloppyCharSvg(ch: string): string {
    return `<svg class="cell" viewBox="0 0 ${extentOf(spec[ch])} ${CHAR_ROWS}" preserveAspectRatio="xMidYMid meet"><path class="ink" d="${sloppyCharD(ch)}" fill-rule="evenodd"/></svg>`;
}

export function sloppyGlyphSvg(ch: string): string {
    return `<svg class="tglyph" viewBox="0 0 ${extentOf(spec[ch])} ${CHAR_ROWS}"><path class="ink" d="${sloppyCharD(ch)}" fill-rule="evenodd"/></svg>`;
}

export function sloppyFaviconD(ch: string): string {
    const cols = extentOf(spec[ch]);
    const xs = makeLattice(cols, 1, 1, cols);
    const ys = makeLattice(CHAR_ROWS, -1, 1, CHAR_ROWS);
    const circles = makeLatticeCircles(xs, ys, R_MAX, 0);
    const { valid, ds } = compileChar(spec[ch], circles);
    if (!valid) throw new Error("favicon glyph failed to compile: " + ch);
    return ds.join(" ");
}

export function sloppyFieldOut(k: string, v: number): string {
    return k === "factor" ? v.toFixed(2) : v > 0 ? "+" + v : String(v);
}
