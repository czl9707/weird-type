'use strict';

import ClipperLib from 'clipper-lib';

// Skew renderer: each char is a full plate minus subtract regions and carving
// strokes, then its radius tokens round the surviving outline corners. Both
// the uniform grid and the skew grid are two families of straight axis lines
// (7 each); a char references lattice nodes by axis index, so the same spec
// renders on any axis configuration. Every cut carries figma stroke
// semantics: its polygon plus square-cap buffers of half the carve width
// around each edge. Output is ONE path, never stacked shapes. The radius is
// applied AFTER the boolean: the corner being rounded is the one the carves
// actually leave, so where a carve crosses a token's corner the arc starts
// from the carve edge instead of the node and no sharp angle survives at the
// cut.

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
    // optional carve taper: carve width scales linearly along each carve from
    // thin at the skew corner to thick at the opposite corner
    taper?: Taper;
};

type Pt = { x: number; y: number };
type Ring = Pt[];

const DEFAULTS: RenderParams = { carveWidth: 15, radiusSize: 0.75, radiusMode: 'chamfer', skewA: 1, skewB: 1 };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }

// interior axis line k endpoints pull toward the uniform position 80k as the
// skew factor goes to 0; border lines never move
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

// one cut with stroke semantics: its polygon (when closed) plus square-cap
// buffers of halfWidth around each of its edges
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

// trapezoid stroke for a tapered carve: width scales linearly along the
// taper direction (pointing at the squeeze corner) from thin near the corner
// to thick at the opposite side. t = projection of the point onto the
// direction, normalized by the half plate diagonal, so t = −1 at the squeeze
// corner (width factor 1 − strength, zero only at full strength where the
// carve meets the corner) and +1 at the opposite corner (factor 1 + strength).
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
    return parts.filter(p => p.length);
}

function distToSeg(p: number[], a: number[], b: number[]): number {
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const l2 = abx * abx + aby * aby;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / l2)) : 0;
    return Math.hypot(p[0] - (a[0] + t * abx), p[1] - (a[1] + t * aby));
}

// even-odd containment on one ring
function pointInRing(x: number, y: number, ring: number[][]): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

// Post-boolean corner rounding for the radius tokens. Each token claims the
// outline vertices near its node and inside its dir quadrant (carves crossing
// a corner leave those vertices, so the rounding lands on the real surviving
// geometry), caps each tangent at the token's cell reach along its edge
// direction, clamps pairs sharing an edge (figma clamp semantics), and
// replaces a corner only when the replacement removes ink: polygon-convex
// corners only, and the arc must bulge into the material — on outer rings
// that is inside the ring, on holes outside it. A corner carved into
// concavity stays sharp instead of growing material back. Arc sizes beyond
// one cell hold at the cell, matching the old region construction's
// border-radius cap.
function applyRadii(multi: number[][][][], tokens: RadiusToken[], cutSegs: [Pt, Pt][], carveWidth: number, nodes: Pt[][], p: RenderParams, S: number): number[][][][] {
    if (!tokens.length || !multi.length) return multi;
    const cell = S / 6;
    const sizeCap = p.radiusMode === 'arc' ? Math.min(p.radiusSize, 1) : p.radiusSize;

    const td = tokens.map(tok => {
        const [k, m] = tok.at;
        const P = nodes[k]?.[m];
        const A = nodes[k + (tok.dir[0] === 'r' ? 1 : -1)]?.[m];
        const B = nodes[k]?.[m + (tok.dir[1] === 'b' ? 1 : -1)];
        if (!P || !A || !B || !finite([P, A, B])) return null;
        const lenA = Math.hypot(A.x - P.x, A.y - P.y);
        const lenB = Math.hypot(B.x - P.x, B.y - P.y);
        if (lenA < 1e-9 || lenB < 1e-9) return null;
        return {
            P,
            lenA,
            lenB,
            dA: { x: (A.x - P.x) / lenA, y: (A.y - P.y) / lenA },
            dB: { x: (B.x - P.x) / lenB, y: (B.y - P.y) / lenB },
            // cell parallelogram basis (A-P, B-P) for the capsule test
            eA: { x: A.x - P.x, y: A.y - P.y },
            eB: { x: B.x - P.x, y: B.y - P.y },
        };
    }).filter((t): t is NonNullable<typeof t> => t !== null);
    if (!td.length) return multi;

    const roundRing = (ring: number[][], hole: boolean): number[][] => {
        const n = ring.length;
        const claim = new Array<number>(n).fill(-1);
        for (let i = 0; i < n; i++) {
            let best = -1, bestD = Infinity;
            for (let t = 0; t < td.length; t++) {
                const vx = ring[i][0] - td[t].P.x, vy = ring[i][1] - td[t].P.y;
                // the token owns the diagonal quadrant its dir points into:
                // vertices on the far sides of the node belong to other corners
                if (vx * td[t].dA.x + vy * td[t].dA.y < -1e-6) continue;
                if (vx * td[t].dB.x + vy * td[t].dB.y < -1e-6) continue;
                // and only inside its cell box — a vertex beyond the box
                // belongs to a neighboring feature, and no tangent from this
                // token could round it without leaving the capsule
                const det = td[t].eA.x * td[t].eB.y - td[t].eA.y * td[t].eB.x;
                if (Math.abs(det) > 1e-9) {
                    const alpha = (vx * td[t].eB.y - vy * td[t].eB.x) / det;
                    const beta = (td[t].eA.x * vy - td[t].eA.y * vx) / det;
                    if (alpha < -0.02 || alpha > 1.02 || beta < -0.02 || beta > 1.02) continue;
                }
                const d = Math.hypot(vx, vy);
                if (d < bestD) { bestD = d; best = t; }
            }
            claim[i] = best;
        }
        const tBack = new Array<number>(n).fill(0);
        const tFwd = new Array<number>(n).fill(0);
        const valid = new Array<boolean>(n).fill(false);
        // carve junction corners (notch mouths where a cut ends on an edge or
        // meets another cut) belong to no token cell, but the design rounds
        // them: claim by proximity to the cut's center-line
        const cutClaim = new Array<boolean>(n).fill(false);
        for (let i = 0; i < n; i++) {
            let sharp = 1;
            if (claim[i] < 0) {
                // junction rounding fades in with corner sharpness: a vertex
                // nearly straight along a carve wall keeps the wall crisp, and
                // the fade removes the pop a hard angle gate would flicker on
                const pv = ring[(i + n - 1) % n], nv = ring[(i + 1) % n];
                const e1x = ring[i][0] - pv[0], e1y = ring[i][1] - pv[1];
                const e2x = nv[0] - ring[i][0], e2y = nv[1] - ring[i][1];
                const ll1 = Math.hypot(e1x, e1y), ll2 = Math.hypot(e2x, e2y);
                if (ll1 < 1e-9 || ll2 < 1e-9) continue;
                const ang = Math.acos(clamp((e1x * e2x + e1y * e2y) / (ll1 * ll2), -1, 1)) * 180 / Math.PI;
                sharp = clamp((180 - ang) / 30, 0, 1);
                if (sharp <= 0) continue;
                for (const [a, b] of cutSegs) {
                    if (distToSeg([ring[i][0], ring[i][1]], [a.x, a.y], [b.x, b.y]) < carveWidth) { cutClaim[i] = true; break; }
                }
                if (!cutClaim[i]) continue;
            }
            const tdi = claim[i] >= 0 ? td[claim[i]] : null;
            const prev = ring[(i + n - 1) % n], v = ring[i], next = ring[(i + 1) % n];
            const e1x = v[0] - prev[0], e1y = v[1] - prev[1];
            const e2x = next[0] - v[0], e2y = next[1] - v[1];
            const l1 = Math.hypot(e1x, e1y), l2 = Math.hypot(e2x, e2y);
            if (l1 < 1e-6 || l2 < 1e-6) continue;
            // cell reach along an axis edge is the smaller of the size cap and
            // the room left to the box boundary along the travel direction —
            // a claimed vertex mid-edge must not round past the node. The
            // axis match blends smoothly between the room cap and the cell
            // cap so a cut edge drifting in angle never jumps its tangent.
            const capFor = (mx: number, my: number, ownLen: number) => {
                if (!tdi) return Math.min(sizeCap * cell * sharp, ownLen);
                const wx = v[0] - tdi.P.x, wy = v[1] - tdi.P.y;
                const pA = wx * tdi.dA.x + wy * tdi.dA.y;
                const pB = wx * tdi.dB.x + wy * tdi.dB.y;
                const dotA = mx * tdi.dA.x + my * tdi.dA.y;
                const dotB = mx * tdi.dB.x + my * tdi.dB.y;
                const blend = (dot: number, sizeLen: number, room: number) => {
                    const w = clamp((Math.abs(dot) - 0.95) / 0.05, 0, 1);
                    return w * Math.min(sizeCap * sizeLen, Math.max(0, room)) + (1 - w) * sizeCap * cell;
                };
                return Math.min(
                    blend(dotA, tdi.lenA, dotA > 0 ? tdi.lenA - pA : pA),
                    blend(dotB, tdi.lenB, dotB > 0 ? tdi.lenB - pB : pB),
                    ownLen,
                );
            };
            const a1 = capFor(-e1x / l1, -e1y / l1, l1);
            const a2 = capFor(e2x / l2, e2y / l2, l2);
            if (a1 < 0.5 || a2 < 0.5) continue;
            tBack[i] = a1;
            tFwd[i] = a2;
            valid[i] = true;
        }
        // corners sharing an edge scale together when their tangents overrun it
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            if (!valid[i] || !valid[j]) continue;
            const l = Math.hypot(ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]);
            const sum = tFwd[i] + tBack[j];
            if (sum > l && sum > 1e-9) {
                const fct = l / sum;
                tFwd[i] *= fct;
                tBack[j] *= fct;
            }
        }
        const out: number[][] = [];
        for (let i = 0; i < n; i++) {
            if (!valid[i]) { out.push(ring[i]); continue; }
            const prev = ring[(i + n - 1) % n], v = ring[i], next = ring[(i + 1) % n];
            const l1 = Math.hypot(v[0] - prev[0], v[1] - prev[1]);
            const l2 = Math.hypot(next[0] - v[0], next[1] - v[1]);
            const d1 = { x: (v[0] - prev[0]) / l1, y: (v[1] - prev[1]) / l1 };
            const d2 = { x: (next[0] - v[0]) / l2, y: (next[1] - v[1]) / l2 };
            // rounding must only remove ink: the sampled arc must sit inside
            // the material — inside an outer ring, outside a hole (where
            // cutting means enlarging the hole)

            // both directions leave the corner along its edges (d1 points
            // INTO the corner, so the walk toward T1 runs on -d1)
            const o1 = { x: -d1.x, y: -d1.y };
            // at a reflex corner (carve neck: material wraps > 180°) the
            // between-edges cone is the void, and the arc that cuts the tip
            // sweeps the material side as a tangent circle
            const bis = { x: o1.x + d2.x, y: o1.y + d2.y };
            const bisLen = Math.hypot(bis.x, bis.y);
            const reflex = !(pointInRing(v[0] + (bis.x / bisLen) * 2, v[1] + (bis.y / bisLen) * 2, ring) === !hole);

            const buildRepl = (t1: number, t2: number): number[][] => {
                if (p.radiusMode === 'chamfer') {
                    return [
                        [v[0] - d1.x * t1, v[1] - d1.y * t1],
                        [v[0] + d2.x * t2, v[1] + d2.y * t2],
                    ];
                }
                if (reflex) {
                    // circle tangent to both edge lines, centered on the
                    // material bisector; equal tangent distance on both sides
                    // keeps the tangency exact. The short way around the
                    // center crosses the void cone, so the arc walks the long
                    // way — through material, cutting the corner tip
                    const t = Math.min(t1, t2);
                    const halfVoid = Math.acos(clamp(o1.x * d2.x + o1.y * d2.y, -1, 1)) / 2;
                    const m = t / Math.cos(halfVoid);
                    const bm = { x: -bis.x / bisLen, y: -bis.y / bisLen };
                    const C = [v[0] + bm.x * m, v[1] + bm.y * m];
                    const T1 = [v[0] + o1.x * t, v[1] + o1.y * t];
                    const T2 = [v[0] + d2.x * t, v[1] + d2.y * t];
                    const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]);
                    const a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]);
                    let span = a2 - a1;
                    while (span > Math.PI) span -= 2 * Math.PI;
                    while (span < -Math.PI) span += 2 * Math.PI;
                    const total = (2 * Math.PI - Math.abs(span)) * Math.sign(-span || 1);
                    const R = Math.hypot(T1[0] - C[0], T1[1] - C[1]);
                    const arc: number[][] = [];
                    for (let s = 0; s <= ARC_STEPS; s++) {
                        const ang = a1 + total * (s / ARC_STEPS);
                        arc.push([C[0] + Math.cos(ang) * R, C[1] + Math.sin(ang) * R]);
                    }
                    return arc;
                }
                const arc: number[][] = [];
                // the arc stays inside the corner wedge
                for (let s = 0; s <= ARC_STEPS; s++) {
                    const beta = (Math.PI / 2) * (1 - s / ARC_STEPS);
                    const u = t1 * (1 - Math.cos(beta));
                    const w = t2 * (1 - Math.sin(beta));
                    arc.push([v[0] + u * o1.x + w * d2.x, v[1] + u * o1.y + w * d2.y]);
                }
                return arc;
            };
            // the arc must stay inside the material AND inside the token's
            // cell box: near a cut the full tangent reach can cross the carved
            // space or spill past the node into the neighboring cell, so
            // shrink the corner until it fits and keep it sharp when even an
            // eighth of the tangents still spills
            const tdi = claim[i] >= 0 ? td[claim[i]] : null;
            const det = tdi ? tdi.eA.x * tdi.eB.y - tdi.eA.y * tdi.eB.x : 0;
            const inBox = (pt: number[]) => {
                if (!tdi || Math.abs(det) < 1e-9) return true;
                const wx = pt[0] - tdi.P.x, wy = pt[1] - tdi.P.y;
                const alpha = (wx * tdi.eB.y - wy * tdi.eB.x) / det;
                const beta = (tdi.eA.x * wy - tdi.eA.y * wx) / det;
                return alpha >= -0.02 && alpha <= 1.02 && beta >= -0.02 && beta <= 1.02;
            };
            // the fit is bisected, not stepped: a halving ladder would make the
            // tangent jump between adjacent poses as the spill threshold
            // crosses, and this gate is "no flicker"
            const fits = (scale: number) => {
                const repl = buildRepl(tBack[i] * scale, tFwd[i] * scale);
                // the reflex arc's deep point is the only one off the boundary;
                // the tangent points hug the edges, where a ray-cast is noisy
                const probes = p.radiusMode === 'chamfer'
                    ? [[(repl[0][0] + repl[1][0]) / 2, (repl[0][1] + repl[1][1]) / 2]]
                    : reflex ? [repl[7]] : [repl[3], repl[7], repl[11]];
                return { repl, ok: probes.every(pt => pointInRing(pt[0], pt[1], ring) === !hole) && repl.every(inBox) };
            };
            const full = fits(1);
            if (full.ok) {
                out.push(...full.repl);
            } else {
                let lo = 0, hi = 1;
                for (let k = 0; k < 9; k++) {
                    const mid = (lo + hi) / 2;
                    if (fits(mid).ok) lo = mid; else hi = mid;
                }
                if (lo >= 0.125) out.push(...fits(lo).repl);
                else out.push(ring[i]);
            }
        }
        return out.length >= 3 ? out : [];
    };

    return multi.map(poly => {
        const isHole = (ring: number[][]) =>
            poly.some(other => other !== ring && ring.slice(0, 5).some(v => pointInRing(v[0], v[1], other)));
        return poly.map(ring => roundRing(ring, isHole(ring))).filter(r => r.length >= 3);
    }).filter(poly => poly.length);
}

function f(v: number): string { return String(Math.round(v * 100) / 100); }

// the sweep must absorb collinear overlaps this construction produces by
// design: jointed radius pairs share their tangent edge, radius legs lie on
// axis lines that subtract edges also follow, and tangent arc endpoints are
// zero-angle cusps. clipper-lib runs its sweep on an integer grid and
// resolves all of these; polygon-clipping returned hairpin detours there.
const SCALE = 1000;

function scaleUp(poly: number[][][]): { X: number; Y: number }[] {
    return poly.map(ring => ring.map(p => ({ X: Math.round(p[0] * SCALE), Y: Math.round(p[1] * SCALE) })));
}

function booleanDifference(plate: number[][][], cuts: number[][][]): number[][][][] {
    // subtracting all cuts in one Execute folds the output ring wherever cut
    // boundaries cross near an exactly-collinear run (a radius edge lying on
    // the axis line a carve strip straddles): the sweep attaches an extra ink
    // wedge to the boundary. Cutting sequentially, one clip path per Execute,
    // keeps every step simple and produces the true boundary.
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
    // a clipper Paths solution is a flat ring list: outers and holes as
    // siblings, hole winding opposite the outer, which one SVG path with the
    // default nonzero fill rule renders correctly
    return [acc.map(ring => ring.map(p => [p.X / SCALE, p.Y / SCALE]))];
}

function ringPath(ring: number[][]): string {
    return 'M' + ring.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
}

// radius corner regions routinely share an exact edge with a neighboring cut
// (jointed pairs share their tangent edge; a radius leg can lie on a subtract
// edge along the same axis line). On those collinear overlaps the clipper
// returns a hairpin detour instead of the chord; its length grows with the
// radius, so strip every ~180° vertex until the boundary is clean.
const HAIRCOS = -0.99;
const SPIKE_HEIGHT = 0.75;
const SPIKE_RATIO = 0.02;

function cleanRing(ring: number[][]): number[][] {
    const pts = [...ring];
    for (;;) {
        // clipper residue on cut-boundary crossings can double back through the
        // same vertex: drop consecutive duplicates, then hairpin vertices
        // (including zero-length chords, where the thinness test is degenerate)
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
                // collinear-overlap detours are hairline relative to their length;
                // a genuine sharp corner (e.g. crossing carves) is proportionally tall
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

// path data for one char on one grid; empty when the char cuts everything away
export function glyphD(spec: CharSpec, grid: GridSpec, params: Partial<RenderParams> = {}): string {
    const p = { ...DEFAULTS, ...params };
    const nodes = buildNodes(grid, p.skewA, p.skewB);
    const S = grid.size;
    const plate: number[][][] = [[[0, 0], [S, 0], [S, S], [0, S]]];
    const cuts = charCuts(spec, nodes, p, S);
    const out = cuts.length ? booleanDifference(plate, cuts) : [plate];
    if (!out || !out.length) return '';
    const cutSegs: [Pt, Pt][] = [];
    for (const c of spec.carves || []) {
        const a = nodes[c[0]]?.[c[1]], b = nodes[c[2]]?.[c[3]];
        if (a && b) cutSegs.push([a, b]);
    }
    for (const s of spec.subtracts || []) {
        const q = [nodes[s[0]]?.[s[1]], nodes[s[2]]?.[s[1]], nodes[s[2]]?.[s[3]], nodes[s[0]]?.[s[3]]];
        for (let i = 0; i < 4; i++) if (q[i] && q[(i + 1) % 4]) cutSegs.push([q[i], q[(i + 1) % 4]]);
    }
    return multiPolyPath(applyRadii(cleanSpikes(out), spec.radii || [], cutSegs, p.carveWidth, nodes, p, S));
}

// hairline overlay: the resolved axis lines themselves
export function gridD(grid: GridSpec, skewA: number, skewB: number): string {
    const { a, b } = resolvedAxes(grid, skewA, skewB);
    const seg = (l: [Pt, Pt]) => `M${f(l[0].x)} ${f(l[0].y)}L${f(l[1].x)} ${f(l[1].y)}`;
    return a.map(seg).join('') + b.map(seg).join('');
}
