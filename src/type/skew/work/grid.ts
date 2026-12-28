'use strict';

import type { Axes, AxisPair } from './render.ts';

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
    const horizontal = cascadeTable(size, (5 * (x + 1)) / 2);
    const vertical = cascadeTable(size, (5 * (1 - y)) / 2);
    const border = (atEnd: boolean): AxisPair => (atEnd ? [size, size] : [0, 0]);
    return {
        a: [0, 1, 2, 3, 4, 5, 6].map(k => {
            if (k === 0) return border(false);
            if (k === 6) return border(true);
            const u = k * cell;
            return [
                lerp(u, horizontal[k - 1], Math.max(Math.max(y, 0), (Math.abs(x) * (1 + y)) / 2)),
                lerp(u, horizontal[k - 1], Math.max(Math.max(-y, 0), (Math.abs(x) * (1 - y)) / 2)),
            ] as AxisPair;
        }),
        b: [0, 1, 2, 3, 4, 5, 6].map(m => {
            if (m === 0) return border(false);
            if (m === 6) return border(true);
            const u = m * cell;
            return [
                lerp(u, vertical[m - 1], Math.max(Math.max(x, 0), (Math.abs(y) * (1 + x)) / 2)),
                lerp(u, vertical[m - 1], Math.max(Math.max(-x, 0), (Math.abs(y) * (1 - x)) / 2)),
            ] as AxisPair;
        }),
    };
}

export function skewTaper(size: number, a: number, b: number): { dir: [number, number]; strength: number } | null {
    const strength = (Math.abs(a) + Math.abs(b)) / 2;
    if (strength <= 0) return null;
    const len = Math.hypot(a, -b);
    return { dir: [-a / len, b / len], strength: Math.min(1, strength) };
}
