'use strict';

import { glyphD } from './render.ts';
import { buildAxes, skewTaper } from './grid.ts';
import spec from './spec.json';

// server-side glyph rendering: the hero plate SSRs at the rest pose (full
// skew) and the client engine re-renders from the cursor
export interface SkewGlyphStyle {
    size?: number;
    a?: number;
    b?: number;
    radiusMode?: "chamfer" | "arc";
    radiusSize?: number;
    carveWidth?: number;
}

export function skewGlyph(ch: string, style: SkewGlyphStyle = {}): string {
    const { size = 480, a = 1, b = 1, radiusMode = "chamfer", radiusSize = 0.75, carveWidth = 15 } = style;
    return glyphD(spec.chars[ch], { size, axes: buildAxes(size, a, b) }, { skewA: 1, skewB: 1, radiusSize, carveWidth, radiusMode, taper: skewTaper(size, a, b) ?? undefined });
}

// small accent glyphs (brand, phrase cards) read better with the wide carve
// and arc radius than the plate's rest pose
export const ACCENT_STYLE: SkewGlyphStyle = { radiusMode: "arc", radiusSize: 1, carveWidth: 30 };
