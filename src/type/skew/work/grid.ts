'use strict';

import type { Axes, AxisPair } from './render.ts';

// Skew lattice generator. x and y are two independent signed bend depths in
// [-1, 1]; the four slider corners are the four squeeze corners tr/tl/br/bl.
// The corner owns its two ADJACENT edges: they cascade (anchored gap ~half
// of the edge, factor 2 per line) while the two opposite edges stay uniform.
// Every endpoint is a continuous blend, so no state jumps:
//   top edge    cascades with strength max(y, 0),  anchor lerps left  -> right by (1+x)/2
//   bottom edge cascades with strength max(-y, 0), same anchor blend
//   right edge  cascades with strength max(x, 0),  anchor lerps bottom -> top by (1+y)/2
//   left edge   cascades with strength max(-x, 0), same anchor blend
// At a=0 the top/bottom sit at the 50/50 blend of the two mirrored cascades
// (a mild symmetric cascade) while both sides rest uniform — the squeeze
// passing through the middle of the edge. The renderer takes the returned
// grid definition only — nothing here knows how glyphs are drawn.

// Gap weights fall off by factor 2 per line away from the squeeze index s
// (0 = anchored at the edge start, 5 = at the end, 2.5 = centered under the
// edge middle: lines gather at both corners with the void at the middle).
// s = 0 reproduces the original left/top cascade exactly, s = 5 its mirror.
function cascadeToward(size: number, s: number): number[] {
    const w: number[] = [];
    for (let j = 0; j < 6; j++) w.push(Math.pow(2, -Math.abs(j - s)));
    const sum = w.reduce((acc, v) => acc + v, 0);
    const pos: number[] = [];
    let acc = 0;
    for (let j = 0; j < 5; j++) {
        acc += w[j];
        pos.push((size * acc) / sum);
    }
    return pos;
}

const lerp = (u: number, v: number, t: number) => u + (v - u) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function buildAxes(size: number, a: number, b: number): Axes {
    const x = clamp(a, -1, 1);
    const y = clamp(b, -1, 1);
    const cell = size / 6;
    // squeeze index slides along the edge with the bend slider; the shared
    // table per family keeps mirrored corners exact mirrors
    const horizontal = cascadeToward(size, (5 * (1 - x)) / 2);
    const vertical = cascadeToward(size, (5 * (1 + y)) / 2);
    const border = (atEnd: boolean): AxisPair => (atEnd ? [size, size] : [0, 0]);
    return {
        a: [0, 1, 2, 3, 4, 5, 6].map(k => {
            if (k === 0) return border(false);
            if (k === 6) return border(true);
            const u = k * cell;
            return [
                lerp(u, horizontal[k - 1], Math.max(y, 0)),
                lerp(u, horizontal[k - 1], Math.max(-y, 0)),
            ] as AxisPair;
        }),
        b: [0, 1, 2, 3, 4, 5, 6].map(m => {
            if (m === 0) return border(false);
            if (m === 6) return border(true);
            const u = m * cell;
            return [
                lerp(u, vertical[m - 1], Math.max(x, 0)),
                lerp(u, vertical[m - 1], Math.max(-x, 0)),
            ] as AxisPair;
        }),
    };
}

// the corner the lattice squeezes toward, as a continuous direction (x, -y)
// normalized, plus the taper depth: mean of the two bend depths, 0 when the
// grid is uniform. Null when nothing is skewed — the renderer then keeps
// every carve at uniform width.
export function skewTaper(size: number, a: number, b: number): { dir: [number, number]; strength: number } | null {
    const strength = (Math.abs(a) + Math.abs(b)) / 2;
    if (strength <= 0) return null;
    const len = Math.hypot(a, -b);
    return { dir: [a / len, -b / len], strength: Math.min(1, strength) };
}
