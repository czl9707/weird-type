'use strict';

import ClipperLib from 'clipper-lib';

export type AxisPair = [number, number];
export type Axes = { a: AxisPair[]; b: AxisPair[] };
export type GridSpec = { size: number; axes: Axes };
export type Carve = [number, number, number, number];
export type RadiusDir = 'rt' | 'rb' | 'lt' | 'lb';
export type RadiusToken = { at: [number, number]; dir: RadiusDir };
export type CharSpec = { subtracts?: number[][]; carves?: Carve[]; radii?: RadiusToken[] };
export type RadiusMode = 'chamfer' | 'arc';
export type Taper = { dir: [number, number]; strength: number };
export type RenderParams = {
    carveWidth: number;
    radiusSize: number;
    radiusMode: RadiusMode;
    skewA: number;
    skewB: number;
    taper?: Taper;
};

type Pt = { x: number; y: number };
type Ring = Pt[];

const DEFAULTS: RenderParams = { carveWidth: 15, radiusSize: 0.75, radiusMode: 'chamfer', skewA: 1, skewB: 1 };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }

function resolvedAxes(grid: GridSpec, skewA: number, skewB: number): { a: [Pt, Pt][]; b: [Pt, Pt][] } {
    const S = grid.size;
    const cell = S / 6;
    const a = grid.axes.a.map((pair, k) => {
        const rest = k === 0 || k === 6;
        const at = k * cell;
        const top = rest ? pair[0] : lerp(at, pair[0], skewA);
        const bottom = rest ? pair[1] : lerp(at, pair[1], skewA);
        return [{ x: top, y: 0 }, { x: bottom, y: S }] as [Pt, Pt];
    });
    const b = grid.axes.b.map((pair, m) => {
        const rest = m === 0 || m === 6;
        const at = m * cell;
        const right = rest ? pair[0] : lerp(at, pair[0], skewB);
        const left = rest ? pair[1] : lerp(at, pair[1], skewB);
        return [{ x: S, y: right }, { x: 0, y: left }] as [Pt, Pt];
    });
    return { a, b };
}

function lineIntersect(l1: [Pt, Pt], l2: [Pt, Pt]): Pt {
    const [p1, p2] = l1, [p3, p4] = l2;
    const den = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
    if (Math.abs(den) < 1e-9) throw new Error('parallel axis lines');
    const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / den;
    return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) };
}

export function buildNodes(grid: GridSpec, skewA: number, skewB: number): Pt[][] {
    const { a, b } = resolvedAxes(grid, skewA, skewB);
    return a.map(la => b.map(lb => lineIntersect(la, lb)));
}

function polyRing(pts: Pt[]): Ring {
    const out = pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 1e-9);
    if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < 1e-9) out.pop();
    return out;
}

function strokedPoly(pts: Pt[], half: number): number[][][] {
    const ring = polyRing(pts);
    const parts: number[][][] = [];
    if (ring.length > 2) parts.push([ring.map(p => [p.x, p.y])]);
    for (let i = 0; i < ring.length - 1; i++) parts.push(segBuffer(ring[i], ring[i + 1], half));
    return parts;
}

function segBuffer(a: Pt, b: Pt, half: number): number[][][] {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9 || half <= 0) return [];
    const ux = dx / len, uy = dy / len;
    const nx = -uy * half, ny = ux * half;
    const e1 = { x: a.x - ux * half, y: a.y - uy * half };
    const e2 = { x: b.x + ux * half, y: b.y + uy * half };
    const quad = [
        { x: e1.x + nx, y: e1.y + ny },
        { x: e2.x + nx, y: e2.y + ny },
        { x: e2.x - nx, y: e2.y - ny },
        { x: e1.x - nx, y: e1.y - ny },
    ];
    return [[quad.map(p => [p.x, p.y])]];
}

function taperedCut(a: Pt, b: Pt, half: number, taper: Taper, S: number): number[][][] {
    const c = S / 2;
    const R = (S * Math.SQRT2) / 2;
    const at = (p: Pt) => Math.max(0, half * (1 + clamp(((p.x - c) * taper.dir[0] + (p.y - c) * taper.dir[1]) / R, -1, 1) * taper.strength));
    const hA = at(a), hB = at(b);
    if (hA < 1e-6 && hB < 1e-6) return [];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return [];
    const ux = dx / len, uy = dy / len;
    const e1 = { x: a.x - ux * hA, y: a.y - uy * hA };
    const e2 = { x: b.x + ux * hB, y: b.y + uy * hB };
    const quad = [
        { x: e1.x - uy * hA, y: e1.y + ux * hA },
        { x: e2.x - uy * hB, y: e2.y + ux * hB },
        { x: e2.x + uy * hB, y: e2.y - ux * hB },
        { x: e1.x + uy * hA, y: e1.y - ux * hA },
    ];
    return [[quad.map(p => [p.x, p.y])]];
}

const ARC_STEPS = 14;

function edgeClamp(P: Pt, A: Pt, S: number): number {
    const dx = A.x - P.x, dy = A.y - P.y;
    let t = Infinity;
    if (dx > 1e-9) t = Math.min(t, (S - P.x) / dx);
    if (dx < -1e-9) t = Math.min(t, -P.x / dx);
    if (dy > 1e-9) t = Math.min(t, (S - P.y) / dy);
    if (dy < -1e-9) t = Math.min(t, -P.y / dy);
    return Math.max(t, 0);
}

function radiusRegion(nodes: Pt[][], token: RadiusToken, params: RenderParams, S: number): Pt[] {
    const [k, m] = token.at;
    const dx = token.dir[0] === 'r' ? 1 : -1;
    const dy = token.dir[1] === 'b' ? 1 : -1;
    const P = nodes[k][m];
    const A = nodes[k + dx][m];
    const B = nodes[k][m + dy];
    const lenA = Math.hypot(A.x - P.x, A.y - P.y);
    const lenB = Math.hypot(B.x - P.x, B.y - P.y);
    const legs = Math.min(params.radiusSize, edgeClamp(P, A, S), edgeClamp(P, B, S));
    const A2 = { x: P.x + (A.x - P.x) * legs, y: P.y + (A.y - P.y) * legs };
    const B2 = { x: P.x + (B.x - P.x) * legs, y: P.y + (B.y - P.y) * legs };
    if (params.radiusMode === 'chamfer') return [P, A2, B2];
    const arcLegs = Math.min(legs, 1);
    const tA = arcLegs * lenA;
    const tB = arcLegs * lenB;
    const d1u = { x: (A.x - P.x) / lenA, y: (A.y - P.y) / lenA };
    const d2u = { x: (B.x - P.x) / lenB, y: (B.y - P.y) / lenB };
    const arc: Pt[] = [];
    for (let i = 0; i <= ARC_STEPS; i++) {
        const beta = (Math.PI / 2) * (1 - i / ARC_STEPS);
        const u = tA * (1 - Math.cos(beta));
        const v = tB * (1 - Math.sin(beta));
        arc.push({ x: P.x + u * d1u.x + v * d2u.x, y: P.y + u * d1u.y + v * d2u.y });
    }
    return [P, ...arc];
}

function finite(pts: Pt[]): boolean {
    return pts.every(p => Number.isFinite(p.x) && Number.isFinite(p.y));
}

export function charCuts(spec: CharSpec, nodes: Pt[][], params: RenderParams, S: number): number[][][] {
    const half = params.carveWidth / 2;
    const parts: number[][][] = [];
    for (const s of spec.subtracts || []) {
        const [k1, m1, k2, m2] = s;
        const quad = [nodes[k1][m1], nodes[k2][m1], nodes[k2][m2], nodes[k1][m2]];
        if (finite(quad)) parts.push(...strokedPoly(quad, half));
    }
    for (const c of spec.carves || []) {
        const [k1, m1, k2, m2] = c;
        const a = nodes[k1][m1], b = nodes[k2][m2];
        if (finite([a, b])) {
            if (params.taper) parts.push(...taperedCut(a, b, half, params.taper, S));
            else parts.push(...segBuffer(a, b, half));
        }
    }
    for (const token of spec.radii || []) {
        const region = radiusRegion(nodes, token, params, S);
        if (finite(region)) parts.push([polyRing(region).map(p => [p.x, p.y])]);
    }
    return parts.filter(p => p.length);
}

function f(v: number): string { return String(Math.round(v * 100) / 100); }

// clipper-lib over polygon-clipping: polygon-clipping hairpins on the
// collinear overlaps this construction produces
const SCALE = 1000;

function scaleUp(poly: number[][][]): { X: number; Y: number }[] {
    return poly.map(ring => ring.map(p => ({ X: Math.round(p[0] * SCALE), Y: Math.round(p[1] * SCALE) })));
}

function booleanDifference(plate: number[][][], cuts: number[][][]): number[][][][] {
    let acc: { X: number; Y: number }[][] = scaleUp([plate[0]]);
    for (const poly of cuts) {
        for (const ring of scaleUp(poly)) {
            const clipper = new ClipperLib.Clipper();
            for (const subject of acc) clipper.AddPath(subject, ClipperLib.PolyType.ptSubject, true);
            clipper.AddPath(ring, ClipperLib.PolyType.ptClip, true);
            const solution = new ClipperLib.Paths();
            const ok = clipper.Execute(ClipperLib.ClipType.ctDifference, solution, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
            if (!ok) throw new Error('boolean difference failed');
            acc = [...solution];
        }
    }
    return [acc.map(ring => ring.map(p => [p.X / SCALE, p.Y / SCALE]))];
}

function ringPath(ring: number[][]): string {
    return 'M' + ring.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
}

const HAIRCOS = -0.99;
const SPIKE_HEIGHT = 0.75;
const SPIKE_RATIO = 0.02;

function cleanRing(ring: number[][]): number[][] {
    const pts = [...ring];
    for (;;) {
        const n = pts.length;
        let drop = -1;
        for (let i = 0; i < n; i++) {
            const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
            if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6 || Math.hypot(c[0] - b[0], c[1] - b[1]) < 1e-6) {
                drop = i;
                break;
            }
        }
        if (drop < 0) {
            for (let i = 0; i < n; i++) {
                const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
                const abx = b[0] - a[0], aby = b[1] - a[1];
                const bcx = c[0] - b[0], bcy = c[1] - b[1];
                const l1 = Math.hypot(abx, aby), l2 = Math.hypot(bcx, bcy);
                const chord = Math.hypot(c[0] - a[0], c[1] - a[1]);
                const cross = abx * bcy - aby * bcx;
                const height = chord < 1e-9 ? 0 : Math.abs(cross) / chord;
                const thin = height < Math.max(SPIKE_HEIGHT, SPIKE_RATIO * Math.max(l1, l2));
                if (l1 > 0 && l2 > 0 && thin && (abx * bcx + aby * bcy) / (l1 * l2) < HAIRCOS) {
                    drop = i;
                    break;
                }
            }
        }
        if (drop < 0) break;
        if (n <= 3) return [];
        pts.splice(drop, 1);
    }
    return pts;
}

function cleanSpikes(multi: number[][][][]): number[][][][] {
    return multi
        .map(poly => poly.map(cleanRing).filter(ring => ring.length >= 3))
        .filter(poly => poly.length);
}

function multiPolyPath(multi: number[][][][]): string {
    return multi.map(poly => poly.map(ringPath).join('')).join(' ');
}

export function glyphD(spec: CharSpec, grid: GridSpec, params: Partial<RenderParams> = {}): string {
    const p = { ...DEFAULTS, ...params };
    const nodes = buildNodes(grid, p.skewA, p.skewB);
    const S = grid.size;
    const plate: number[][][] = [[[0, 0], [S, 0], [S, S], [0, S]]];
    const cuts = charCuts(spec, nodes, p, S);
    if (!cuts.length) return multiPolyPath([plate]);
    const out = booleanDifference(plate, cuts);
    if (!out || !out.length) return '';
    return multiPolyPath(cleanSpikes(out));
}

export function gridD(grid: GridSpec, skewA: number, skewB: number): string {
    const { a, b } = resolvedAxes(grid, skewA, skewB);
    const seg = (l: [Pt, Pt]) => `M${f(l[0].x)} ${f(l[0].y)}L${f(l[1].x)} ${f(l[1].y)}`;
    return a.map(seg).join('') + b.map(seg).join('');
}
