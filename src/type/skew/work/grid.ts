'use strict';

import type { Axes, AxisPair } from './render.ts';

// Skew lattice generator. The two axis families animate separately: the A
// family cascades its TOP edge while the BOTTOM edge stays uniformly spaced,
// the B family cascades its RIGHT edge while the LEFT edge stays uniform. At
// full strength the gap anchored at the uniform edge takes ~half of the edge
// and every next gap halves (factor 2 per line), so the lattice compresses
// toward the far end. Strength 0 is the uniform grid. The renderer takes the
// returned grid definition only — nothing here knows how glyphs are drawn.

const WEIGHTS = [1, 1 / 2, 1 / 4, 1 / 8, 1 / 16, 1 / 32];
const WEIGHT_SUM = WEIGHTS.reduce((a, b) => a + b, 0);

// interior line positions when the cascade anchors at the start of the edge;
// anchoring at the end mirrors it
function cascade(size: number): number[] {
    const pos: number[] = [];
    let acc = 0;
    for (let k = 1; k <= 5; k++) {
        acc += WEIGHTS[k - 1];
        pos.push((size * acc) / WEIGHT_SUM);
    }
    return pos;
}

function mirror(pos: number[], size: number): number[] {
    return pos.slice().reverse().map(v => size - v);
}

const lerp = (u: number, v: number, t: number) => u + (v - u) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// a, b: signed per-family strength. |a|, |b| set how far the edge bends
// (0 = uniform); the sign flips the anchor, so the two sliders walk the four
// corners: +a bends the top edge leftward-anchored (lattice squeezes toward
// the right), −a anchors at the right; +b anchors the right edge at the
// bottom (squeeze toward the top), −b at the top. (+,+) = tr, (−,+) = tl,
// (+,−) = br, (−,−) = bl.
export function buildAxes(size: number, a: number, b: number): Axes {
    const sa = clamp(Math.abs(a), 0, 1);
    const sb = clamp(Math.abs(b), 0, 1);
    const cell = size / 6;
    const base = cascade(size);
    const top = a < 0 ? mirror(base, size) : base;
    const right = b < 0 ? base : mirror(base, size);
    const pair = (u: number, v: number, t: number): AxisPair => [lerp(u, v, t), u];
    const border = (end: boolean): AxisPair => (end ? [size, size] : [0, 0]);
    return {
        a: [0, 1, 2, 3, 4, 5, 6].map(k => (k === 0 ? border(false) : k === 6 ? border(true) : pair(k * cell, top[k - 1], sa))),
        b: [0, 1, 2, 3, 4, 5, 6].map(m => (m === 0 ? border(false) : m === 6 ? border(true) : pair(m * cell, right[m - 1], sb))),
    };
}

// the corner the lattice squeezes toward and how hard: sign of a picks the
// horizontal corner, sign of b the vertical; strength is the mean of the two
// bend depths (0 when the grid is uniform). Null when nothing is skewed —
// the renderer then keeps every carve at uniform width.
export function skewTaper(size: number, a: number, b: number): { corner: [number, number]; strength: number } | null {
    const strength = (Math.abs(a) + Math.abs(b)) / 2;
    if (strength <= 0) return null;
    return {
        corner: [a < 0 ? 0 : size, b < 0 ? size : 0],
        strength: Math.min(1, strength),
    };
}
