import { compileChar, extentOf, makeLattice, makeLatticeCircles, CHAR_ROWS, R_MAX } from "./engine.ts";
import { FILL_RULE, type SloppyTune } from "./constants.ts";
import specJson from "./spec.json";

const spec = specJson as Record<string, any>;

export interface CharRender {
    d: string;
    advance: number;
    fillRule: "nonzero" | "evenodd";
}

export function renderChar(ch: string, tune: SloppyTune = {}): CharRender {
    const { colOff = 0, colWarp = 0, rowOff = 0, rowWarp = 0, factor = R_MAX, emphasis = 0 } = tune;
    const cols = extentOf(spec[ch]);
    const xs = makeLattice(cols, colOff, colWarp, cols);
    const ys = makeLattice(CHAR_ROWS, rowOff, rowWarp, CHAR_ROWS);
    const circles = makeLatticeCircles(xs, ys, factor, emphasis);
    const { valid, ds } = compileChar(spec[ch], circles);
    if (!valid) throw new Error("glyph failed to compile: " + ch);
    return { d: ds.join(" "), advance: cols, fillRule: FILL_RULE };
}
