'use strict';

import type { Axes, AxisPair } from './render.ts';

// Skew lattice generator. x and y are two independent signed bend depths in
// [-1, 1]; the four slider corners are the four squeeze corners tr/tl/br/bl.
// Each family's compression and its tilt are decoupled onto the two axes:
// the columns' overall compression tracks x, their top/bottom tilt tracks y;
// the rows mirror that (compression from y, left/right tilt from x). The
// max with the corner-owned strength keeps the four corners reproducing the
// design cascade exactly:
//   top edge    max(max(y, 0),  |x|·(1+y)/2)
//   bottom edge max(max(-y, 0), |x|·(1-y)/2)
//   right edge  max(max(x, 0),  |y|·(1+x)/2)
//   left edge   max(max(-x, 0), |y|·(1-x)/2)
// The cascade's dense point slides the edge with the signed depth, so each
// knob travels one direction for one direction of animation: dense at the
// tl/bl end at -1, under the edge middle at 0, at the tr/br end at +1. The
// renderer takes the returned grid definition only — nothing here knows how
// glyphs are drawn.

// Sliding-dense cascade. The dense point m sits where the gaps are smallest;
// weights grow away from it by factor 2 per line, capped at the farthest
// gap, so the single void stays at one end and never splits. m slides the
// whole edge with the bend slider: at the corners the table reproduces the
// design cascade exactly, and between two corners of the same family
// (m = 2.5) the lattice squeezes under the edge middle. Every knob then
// travels one direction for one direction of animation — verified
// backtrack-free over the full slide.
function cascadeTable(size: number, m: number): number[] {
    const w: number[] = [];
    for (let j = 0; j < 6; j++) w.push(Math.pow(2, Math.abs(j - m) - 2.5));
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
    // the dense point slides the edge with the bend slider (m = 2.5 under
    // the middle, at the design corner at 0 or 5 per family orientation);
    // the shared table per family keeps mirrored corners exact mirrors
    const horizontal = cascadeTable(size, (5 * (x + 1)) / 2);
    const vertical = cascadeTable(size, (5 * (1 - y)) / 2);
    const border = (atEnd: boolean): AxisPair => (atEnd ? [size, size] : [0, 0]);
    return {
        a: [0, 1, 2, 3, 4, 5, 6].map(k => {
            if (k === 0) return border(false);
            if (k === 6) return border(true);
            const u = k * cell;
            // column compression tracks x; the top/bottom tilt tracks y; the
            // max keeps the corner-owned edge strengths exact
            return [
                lerp(u, horizontal[k - 1], Math.max(Math.max(y, 0), (Math.abs(x) * (1 + y)) / 2)),
                lerp(u, horizontal[k - 1], Math.max(Math.max(-y, 0), (Math.abs(x) * (1 - y)) / 2)),
            ] as AxisPair;
        }),
        b: [0, 1, 2, 3, 4, 5, 6].map(m => {
            if (m === 0) return border(false);
            if (m === 6) return border(true);
            const u = m * cell;
            // row compression tracks y; the left/right tilt tracks x
            return [
                lerp(u, vertical[m - 1], Math.max(Math.max(x, 0), (Math.abs(y) * (1 + x)) / 2)),
                lerp(u, vertical[m - 1], Math.max(Math.max(-x, 0), (Math.abs(y) * (1 - x)) / 2)),
            ] as AxisPair;
        }),
    };
}

// carve taper: cuts run thick at the squeeze corner and thin at the
// opposite one — the direction points away from the squeeze corner as a
// continuous (-x, y) vector, so the thickness flip at every state boundary
// stays jump-free. Strength is the mean of the two bend depths, 0 when the
// grid is uniform. Null when nothing is skewed — the renderer then keeps
// every carve at uniform width.
export function skewTaper(size: number, a: number, b: number): { dir: [number, number]; strength: number } | null {
    const strength = (Math.abs(a) + Math.abs(b)) / 2;
    if (strength <= 0) return null;
    const len = Math.hypot(a, -b);
    return { dir: [-a / len, b / len], strength: Math.min(1, strength) };
}
