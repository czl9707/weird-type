'use strict';

import { glyphD } from './render.ts';
import { buildAxes, skewTaper } from './grid.ts';
import spec from './spec.json';

// server-side glyph rendering: the hero plate SSRs at the rest pose (full
// skew) and the client engine re-renders from the cursor
export function skewGlyph(ch: string, size = 480, a = 1, b = 1): string {
    return glyphD(spec.chars[ch], { size, axes: buildAxes(size, a, b) }, { skewA: 1, skewB: 1, radiusSize: 0.75, carveWidth: 15, radiusMode: 'chamfer', taper: skewTaper(size, a, b) ?? undefined });
}
