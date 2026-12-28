'use strict';

import { glyphD } from './render.ts';
import { buildAxes, skewTaper } from './grid.ts';
import spec from './spec.json';

export interface SkewGlyphStyle {
    size?: number;
    a?: number;
    b?: number;
    radiusMode?: "chamfer" | "arc";
    radiusSize?: number;
    carveWidth?: number;
}

export function skewGlyph(ch: string, style: SkewGlyphStyle = {}): string {
    const { size = 480, a = 1, b = 1, radiusMode = "chamfer", radiusSize = 0.75, carveWidth = 20 } = style;
    return glyphD(spec.chars[ch], { size, axes: buildAxes(size, a, b) }, { skewA: 1, skewB: 1, radiusSize, carveWidth, radiusMode, taper: skewTaper(size, a, b) ?? undefined });
}

// small accent glyphs (brand, phrase cards) read better with the wide carve
// and arc radius than the plate's rest pose
export const ACCENT_STYLE: SkewGlyphStyle = { radiusMode: "arc", radiusSize: 1, carveWidth: 30 };

export type SkewFieldKey = "skewA" | "skewB" | "radiusSize" | "carveWidth";

export function skewFieldOut(k: SkewFieldKey, v: number): string {
    if (k === "radiusSize") return (v / 100).toFixed(2);
    if (k === "carveWidth") return v + "px";
    return (v > 0 ? "+" : "") + v + "%";
}
