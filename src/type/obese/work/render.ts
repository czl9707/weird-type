'use strict';

// Two-stage rounded-union renderer (figma parity).
//
// Spec model: char = { adds: [{ rect, corners }] } — adds only. rect in grid
// units; corners = { tl, tr, br, bl } each 'S' | 'L' | undefined.
//
// stage 1 — per-shape corner rounding: every tokened corner of every add cuts
// ink at its pairwise-clamped token radius, including corners hidden inside
// the merged union (figma rounds shapes before merging, so interior seams get
// bowtie notches). Corners without tokens neither cut nor clamp.
//
// stage 2 — global rounding: every remaining sharp vertex of the merged
// outline gets r = min(S, half of each adjacent segment, the segment remainder
// after stage-1 arcs consumed their share of it — figma's fit math), cut if
// the turn is convex, fillet if concave.
//
// The union outline is recovered analytically: each piece is a rounded rect
// (a tokened corner IS the cut disc — the notch region around the disc is
// inkless), all piece edges are intersected pairwise into an arrangement, and
// a sub-segment is union boundary iff the point just left of its midpoint is
// white (piece ink = inside rect AND inside every corner disc, tested
// exactly). Boundary sub-segments walk into loops with ink on the right.
// Output is ONE path of consistently wound loops — compositing several
// antialiased shapes (separate paths, or a mask over a fill) multiplies
// coverages wherever they share an edge, which shows as gray ghost hairlines
// at fractional display scales; single-path output computes coverage once.

export type CornerKey = 'tl' | 'tr' | 'br' | 'bl';
export type CornerToken = 'S' | 'L';
export type Rect = { x0: number; x1: number; y0: number; y1: number };
export type Corners = Partial<Record<CornerKey, CornerToken>>;

// corners carry the raw token spelling until resolveShape validates it
export type CharAdd = { rect: Rect; corners?: Partial<Record<CornerKey, string>> };
export type ShapeFit = Partial<Record<CornerKey, number>> & { _rect?: Partial<Rect>; _corners?: Corners };
export type CharFit = Record<string, ShapeFit | number>;
export type CharSpec = { adds: CharAdd[]; subs?: unknown[]; fit?: Record<string, CharFit> };
export type Radii = { S: number; L: number };

const RADII: Radii = { S: 30, L: 100 };

const EPS = 1e-6;
const HPI = Math.PI / 2;

type Mapper = (u: number) => number;

// Quadratic boundary progression of the obese grid: five column weights
// (N + i*step)^2 normalized to total — the same shape as the reference
// grids in spec.json. bias in [-1, 1]: 0 is uniform, negative mirrors the
// weights (fat left / fat bottom), positive the opposite side. stepMax
// scales the deflection; the hero and playground run the tuned 40, the
// Brand wordmark pulls 25.
const PROGRESSION_N = 150;
const PROGRESSION_STEP = 40;
function progression(bias: number, total: number, stepMax = PROGRESSION_STEP): number[] {
  const step = stepMax * Math.abs(bias);
  let w = [0, 1, 2, 3, 4].map(i => Math.pow(PROGRESSION_N + i * step, 2));
  if (bias < 0) w = w.reverse();
  const sum = w.reduce((a, b) => a + b, 0);
  w = w.map(v => v * total / sum);
  const b = [0];
  for (let i = 0; i < 4; i++) b.push(b[i] + w[i]);
  b.push(total);
  return b;
}

function makeMapper(lines: number[]): Mapper {
  if (!Array.isArray(lines) || lines.length < 2) throw new Error('grid boundaries: need >= 2 values');
  for (let k = 0; k < lines.length; k++) {
    if (!Number.isFinite(lines[k])) throw new Error('grid boundary not finite at ' + k);
    if (k > 0 && lines[k] <= lines[k - 1]) throw new Error('grid boundaries must strictly increase');
  }
  return function uToPx(u: number): number {
    if (!Number.isFinite(u) || u < 0 || u > lines.length - 1) throw new Error('unit out of range: ' + u);
    const k = Math.floor(u);
    if (k === lines.length - 1) return lines[k];
    return lines[k] + (u - k) * (lines[k + 1] - lines[k]);
  };
}

type Pt = { x: number; y: number };
type Cut = { x: number; y: number; r: number; ix: number; iy: number; cx: number; cy: number };

// A resolved shape in px: straight rect + per-corner clamped radii.
// fit (optional) carries hand-fitted data for the reference radius settings:
// numeric corner entries override the clamped token radius, _rect/_corners
// reshape the piece itself.
function resolveShape(shape: CharAdd, X: Mapper, Y: Mapper, R: Radii, fit?: ShapeFit): ResolvedShape {
  const r: Rect = fit && fit._rect ? { ...shape.rect, ...fit._rect } : shape.rect;
  const corners = fit && fit._corners ? { ...(shape.corners || {}), ...fit._corners } : (shape.corners || {});
  for (const k of ['x0', 'x1', 'y0', 'y1'] as const) {
    if (!Number.isFinite(r[k])) throw new Error('rect.' + k + ' not finite: ' + r[k]);
  }
  const x0 = X(r.x0), x1 = X(r.x1), y0 = Y(r.y0), y1 = Y(r.y1);
  if (x1 <= x0 || y1 <= y0) throw new Error('rect not increasing after mapping');
  const w = x1 - x0, h = y1 - y0;
  const c = corners;
  for (const key of ['tl', 'tr', 'br', 'bl'] as const) {
    if (c[key] !== undefined && c[key] !== 'S' && c[key] !== 'L') throw new Error('bad corner token: ' + key + '=' + c[key]);
  }
  // figma clamp semantics: corners sharing an edge scale down together when
  // their sum exceeds the edge length; a lone corner keeps its full radius up
  // to the edge length
  const rad: Record<CornerKey, number> = { tl: c.tl ? R[c.tl as CornerToken] : 0, tr: c.tr ? R[c.tr as CornerToken] : 0, br: c.br ? R[c.br as CornerToken] : 0, bl: c.bl ? R[c.bl as CornerToken] : 0 };
  for (const [a, b, len] of [['tl', 'tr', w], ['tr', 'br', h], ['br', 'bl', w], ['bl', 'tl', h]] as [CornerKey, CornerKey, number][]) {
    const sum = rad[a] + rad[b];
    if (sum > len) {
      const s = len / sum;
      rad[a] *= s;
      rad[b] *= s;
    }
  }
  if (fit) for (const key of ['tl', 'tr', 'br', 'bl'] as const) {
    if (Number.isFinite(fit[key])) rad[key] = fit[key] as number;
  }
  const snap = (v: number) => (v >= 1 ? v : 0); // sub-pixel radii render as sharp corners
  return { x0, x1, y0, y1, tl: snap(rad.tl), tr: snap(rad.tr), br: snap(rad.br), bl: snap(rad.bl), cuts: [] };
}

const INTO: Record<CornerKey, [number, number]> = { tl: [1, 1], tr: [-1, 1], br: [-1, -1], bl: [1, -1] };

type ResolvedShape = { x0: number; x1: number; y0: number; y1: number; tl: number; tr: number; br: number; bl: number; cuts: Cut[] };

// stage-1 cut list attached to each resolved add (the notch discs)
function attachCuts(adds: ResolvedShape[]): ResolvedShape[] {
  for (const s of adds) {
    s.cuts = [];
    for (const key of ['tl', 'tr', 'br', 'bl'] as const) {
      const r = s[key];
      if (!r) continue;
      const [ix, iy] = INTO[key];
      const x = ix > 0 ? s.x0 : s.x1;
      const y = iy > 0 ? s.y0 : s.y1;
      s.cuts.push({ x, y, r, ix, iy, cx: x + ix * r, cy: y + iy * r });
    }
  }
  return adds;
}

// exact point-in-piece: inside the rect and inside every notch disc of its
// corner squares (matches the old cell predicate cutHits, but continuous)
function inPiece(s: ResolvedShape, p: Pt, sharp?: boolean): boolean {
  if (p.x < s.x0 || p.x > s.x1 || p.y < s.y0 || p.y > s.y1) return false;
  if (sharp) return true;
  for (const c of s.cuts) {
    const inSq = p.x >= Math.min(c.x, c.cx) && p.x <= Math.max(c.x, c.cx)
      && p.y >= Math.min(c.y, c.cy) && p.y <= Math.max(c.y, c.cy);
    if (inSq) {
      const dx = p.x - c.cx, dy = p.y - c.cy;
      if (dx * dx + dy * dy > c.r * c.r) return false;
    }
  }
  return true;
}

function unionInk(pieces: ResolvedShape[], p: Pt, sharp?: boolean): boolean {
  for (const s of pieces) if (inPiece(s, p, sharp)) return true;
  return false;
}

// connected groups of pieces whose rects overlap with positive area — the
// exact analogue of the lattice's 4-connected ink components (diagonal
// contact has zero area and stays separate)
function unionComponents(pieces: ResolvedShape[]): number[] {
  const n = pieces.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = pieces[i], b = pieces[j];
    const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (w > EPS && h > EPS) parent[find(i)] = find(j);
  }
  return pieces.map((_, i) => find(i));
}

type Split = { t: number; p: Pt };
type LineEdge = {
  type: 'L'; ax: number; ay: number; bx: number; by: number;
  dx: number; dy: number; axis: 'v' | 'h'; at: number; splits: Split[];
};
type ArcEdge = { type: 'A'; cx: number; cy: number; r: number; a0: number; a1: number; splits: Split[] };
type Edge = (LineEdge | ArcEdge) & { pi?: number };

// one piece's boundary as a cyclic edge list, clockwise (ink on the right).
// sharp=true returns the plain rect edges (stage-2 fit reference outline).
function pieceEdges(s: ResolvedShape, sharp?: boolean): (LineEdge | ArcEdge)[] {
  const rad = sharp ? { tl: 0, tr: 0, br: 0, bl: 0 } : s;
  const { x0, x1, y0, y1 } = s;
  const E: (LineEdge | ArcEdge)[] = [];
  const line = (a: Pt, b: Pt) => {
    if (Math.abs(b.x - a.x) + Math.abs(b.y - a.y) < EPS) return;
    E.push({
      type: 'L', ax: a.x, ay: a.y, bx: b.x, by: b.y,
      dx: Math.sign(b.x - a.x), dy: Math.sign(b.y - a.y),
      axis: b.x === a.x ? 'v' : 'h', at: b.x === a.x ? a.x : a.y,
      splits: [],
    });
  };
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    if (!r) return;
    E.push({ type: 'A', cx, cy, r, a0, a1, splits: [] });
  };
  line({ x: x0 + rad.tl, y: y0 }, { x: x1 - rad.tr, y: y0 });
  arc(x1 - rad.tr, y0 + rad.tr, rad.tr, -HPI, 0);
  line({ x: x1, y: y0 + rad.tr }, { x: x1, y: y1 - rad.br });
  arc(x1 - rad.br, y1 - rad.br, rad.br, 0, HPI);
  line({ x: x1 - rad.br, y: y1 }, { x: x0 + rad.bl, y: y1 });
  arc(x0 + rad.bl, y1 - rad.bl, rad.bl, HPI, Math.PI);
  line({ x: x0, y: y1 - rad.bl }, { x: x0, y: y0 + rad.tl });
  arc(x0 + rad.tl, y0 + rad.tl, rad.tl, Math.PI, 3 * HPI);
  return E;
}

function pointAt(e: Edge, t: number): Pt {
  if (e.type === 'L') return { x: e.ax + t * (e.bx - e.ax), y: e.ay + t * (e.by - e.ay) };
  return { x: e.cx + e.r * Math.cos(t), y: e.cy + e.r * Math.sin(t) };
}

// unit direction of travel at an edge endpoint
function startDir(e: Edge): [number, number] { return e.type === 'L' ? [e.dx, e.dy] : [-Math.sin(e.a0), Math.cos(e.a0)]; }
function endDir(e: Edge): [number, number] { return e.type === 'L' ? [e.dx, e.dy] : [-Math.sin(e.a1), Math.cos(e.a1)]; }

// right-of-travel normal (piece-interior side); arcs sweep with increasing angle
function rightAt(e: Edge, t: number): [number, number] {
  if (e.type === 'L') return [-e.dy, e.dx];
  return [-Math.cos(t), -Math.sin(t)];
}

function inSpan(e: ArcEdge, t: number): boolean {
  let d = t - e.a0;
  d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return d <= e.a1 - e.a0 + 1e-9;
}

// atan2 results live in (-pi, pi] but arc params run [a0, a1] (e.g. pi..3pi/2
// for the tl corner) — fold an intersection angle into the arc's own range
function arcParam(e: ArcEdge, t: number): number {
  let d = t - e.a0;
  d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return e.a0 + d;
}

function addSplit(e: Edge, t: number, p: Pt): void {
  // line params live in [0,1]; arc params are angles in [a0, a1]
  const lo = e.type === 'L' ? 1e-12 : e.a0 + 1e-9;
  const hi = e.type === 'L' ? 1 - 1e-12 : e.a1 - 1e-9;
  if (t > lo && t < hi) e.splits.push({ t, p });
}

function intersectEdges(e1: Edge, e2: Edge): void {
  if (e1.type === 'L' && e2.type === 'L') {
    const dx1 = e1.bx - e1.ax, dy1 = e1.by - e1.ay;
    const dx2 = e2.bx - e2.ax, dy2 = e2.by - e2.ay;
    const den = dx1 * dy2 - dy1 * dx2;
    const scale = (Math.abs(dx1) + Math.abs(dy1)) * (Math.abs(dx2) + Math.abs(dy2));
    if (Math.abs(den) <= 1e-12 * scale) return;
    const t1 = ((e2.ax - e1.ax) * dy2 - (e2.ay - e1.ay) * dx2) / den;
    const t2 = ((e2.ax - e1.ax) * dy1 - (e2.ay - e1.ay) * dx1) / den;
    // a segment crossing is joint: both params must land on their own edges
    // (endpoints count — T-junctions split only the crossed edge; addSplit
    // skips endpoint placement since those vertices exist already)
    if (t1 < -1e-12 || t1 > 1 + 1e-12 || t2 < -1e-12 || t2 > 1 + 1e-12) return;
    const p = pointAt(e1, Math.max(0, Math.min(1, t1)));
    addSplit(e1, t1, p);
    addSplit(e2, t2, p);
    return;
  }
  if (e1.type === 'A' && e2.type === 'A') {
    const dx = e2.cx - e1.cx, dy = e2.cy - e1.cy;
    const dist = Math.hypot(dx, dy);
    if (dist < EPS) return;
    const cosA = (e1.r * e1.r + dist * dist - e2.r * e2.r) / (2 * e1.r * dist);
    if (cosA < -1 || cosA > 1) return;
    const base = Math.atan2(dy, dx);
    const h = Math.acos(cosA);
    for (const s of [1, -1]) {
      const t1 = base + s * h;
      if (!inSpan(e1, t1)) continue;
      const p = pointAt(e1, t1);
      const t2 = arcParam(e2, Math.atan2(p.y - e2.cy, p.x - e2.cx));
      if (!inSpan(e2, t2)) continue;
      addSplit(e1, arcParam(e1, t1), p);
      addSplit(e2, t2, p);
    }
    return;
  }
  const ln = e1.type === 'L' ? e1 : (e2 as LineEdge);
  const arc = e1.type === 'L' ? (e2 as ArcEdge) : e1;
  const dx = ln.bx - ln.ax, dy = ln.by - ln.ay;
  const ox = ln.ax - arc.cx, oy = ln.ay - arc.cy;
  const a = dx * dx + dy * dy;
  const b = 2 * (dx * ox + dy * oy);
  const c = ox * ox + oy * oy - arc.r * arc.r;
  let disc = b * b - 4 * a * c;
  // exact tangencies compute disc as fp noise around zero (~1e-9 of b^2);
  // a miss this small (d⊥ off by <1e-4px) is topologically a touch
  if (disc < -1e-9 * b * b) return;
  if (disc < 0) disc = 0;
  const root = Math.sqrt(disc);
  for (const s of [1, -1]) {
    const t = (-b + s * root) / (2 * a);
    if (t <= 1e-12 || t >= 1 - 1e-12) continue;
    const p = pointAt(ln, t);
    const ta = arcParam(arc, Math.atan2(p.y - arc.cy, p.x - arc.cx));
    if (!inSpan(arc, ta)) continue;
    addSplit(ln, t, p);
    addSplit(arc, ta, p);
  }
}

type Vert = { x: number; y: number; k: string };
type Sub = {
  e: Edge; t0: number; t1: number; v0: Vert; v1: Vert;
  sd: [number, number]; ed: [number, number]; comp: number; consumed?: boolean;
};

// pair a candidate continuation with the current edge at a junction: stay on
// the same ink component through pinch points, then turn as far right as
// possible (right-turn -> straight -> non-reverse, with the pure reverse kept
// for last to close degenerate slivers). Component identity is chirality-free.
function chooseNext(cur: Sub, outs: Sub[]): Sub {
  let pool = outs.filter(o => o.comp === cur.comp);
  if (!pool.length) pool = outs;
  const rev = Math.atan2(-cur.ed[1], -cur.ed[0]);
  let best: Sub | null = null, bestD = Infinity, back: Sub | null = null;
  for (const o of pool) {
    const phi = Math.atan2(o.sd[1], o.sd[0]);
    let dd = rev - phi;
    dd = ((dd % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (dd < 1e-9 || dd > 2 * Math.PI - 1e-9) { back = o; continue; }
    if (dd < bestD) { bestD = dd; best = o; }
  }
  return best || back || pool[0];
}

// union outline loops as ordered lists of directed boundary sub-segments
function buildLoops(pieces: ResolvedShape[], sharp?: boolean): Sub[][] {
  const edges: Edge[] = [];
  pieces.forEach((s, pi) => {
    for (const e of pieceEdges(s, sharp)) edges.push(Object.assign(e, { pi }));
  });
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      // same-piece arcs still cross when a unified/fitted disc outgrows its
      // rect (center past the far edge); only line-line pairs can't
      if (edges[i].pi !== edges[j].pi || edges[i].type === 'A' || edges[j].type === 'A') intersectEdges(edges[i], edges[j]);
    }
  }
  const comp = unionComponents(pieces);
  const compAt = (p: Pt): number => {
    for (const s of pieces) if (inPiece(s, p, sharp)) return comp[pieces.indexOf(s)];
    return -1;
  };
  // vertex registry with tolerance snapping: the same geometric junction can
  // arrive with small fp differences (exact piece endpoint vs a tangency
  // root) and must become ONE vertex, or micro-sliver subs strand the loops.
  // Feature geometry is never finer than ~0.5px, so 1e-4 is safe.
  const vmap = new Map<string, Vert>();
  const V = (p: Pt): Vert => {
    const cx = Math.round(p.x * 1e4), cy = Math.round(p.y * 1e4);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const v = vmap.get((cx + dx) + ':' + (cy + dy));
      if (v && Math.abs(v.x - p.x) < 1e-4 && Math.abs(v.y - p.y) < 1e-4) return v;
    }
    const v = { x: p.x, y: p.y, k: cx + ':' + cy };
    vmap.set(v.k, v);
    return v;
  };
  const subs: Sub[] = [];
  for (const e of edges) {
    const tA = e.type === 'L' ? 0 : e.a0;
    const tB = e.type === 'L' ? 1 : e.a1;
    const pts = [{ t: tA, p: e.type === 'L' ? { x: e.ax, y: e.ay } : pointAt(e, tA) }]
      .concat(e.splits.slice().sort((a, b) => a.t - b.t))
      .concat([{ t: tB, p: e.type === 'L' ? { x: e.bx, y: e.by } : pointAt(e, tB) }]);
    for (let k = 0; k + 1 < pts.length; k++) {
      const p0 = pts[k].p, p1 = pts[k + 1].p;
      if (Math.abs(p1.x - p0.x) + Math.abs(p1.y - p0.y) < EPS) continue;
      const tm = (pts[k].t + pts[k + 1].t) / 2;
      const pm = pointAt(e, tm);
      const [rx, ry] = rightAt(e, tm);
      const [lx, ly] = [-rx, -ry];
      const comp = compAt({ x: pm.x + rx * EPS, y: pm.y + ry * EPS });
      // boundary subs carry ink on the right; a sub with no piece on its
      // right side is inkless on BOTH sides (a sliver wall left over when a
      // unified disc outgrows its piece) and must not enter the walk
      if (comp < 0) continue;
      if (unionInk(pieces, { x: pm.x + lx * EPS, y: pm.y + ly * EPS }, sharp)) continue;
      subs.push({
        e, t0: pts[k].t, t1: pts[k + 1].t,
        v0: V(p0), v1: V(p1),
        sd: startDir(e), ed: endDir(e),
        comp,
      });
    }
  }
  // coincident decomposition pieces can produce identical directed boundary
  // edges — one copy is enough, duplicates would walk and emit twice
  const seenSub = new Set<string>();
  const uniq: Sub[] = [];
  for (const s of subs) {
    const sig = s.v0.k + '|' + s.v1.k + '|' + (s.e.type === 'L'
      ? 'L' + s.e.axis + Math.round(s.e.at * 1e6)
      : 'A' + Math.round(s.e.cx * 1e6) + ',' + Math.round(s.e.cy * 1e6));
    if (seenSub.has(sig)) continue;
    seenSub.add(sig);
    uniq.push(s);
  }
  // stacked decomposition pieces can duplicate a boundary span along one
  // line (one piece's edge continues along another's). Keep one chain: drop
  // subs fully covered by a same-line, same-direction sub.
  const along = (s: Sub): [number, number] => {
    const e = s.e as LineEdge;
    return e.axis === 'v' ? [s.v0.y, s.v1.y] : [s.v0.x, s.v1.x];
  };
  // coincident unified discs duplicate arcs across pieces: within an
  // identical-circle group keep a longest-non-covered subset
  const arcDropped = new Set<Sub>();
  {
    const groups: { cx: number; cy: number; r: number; subs: Sub[] }[] = [];
    for (const s of uniq) {
      if (s.e.type !== 'A') continue;
      const e = s.e;
      let g = groups.find(g => Math.abs(g.cx - e.cx) <= 1e-9 && Math.abs(g.cy - e.cy) <= 1e-9 && Math.abs(g.r - e.r) <= 1e-9);
      if (!g) { g = { cx: e.cx, cy: e.cy, r: e.r, subs: [] }; groups.push(g); }
      g.subs.push(s);
    }
    for (const g of groups) {
      if (g.subs.length < 2) continue;
      const span = (s: Sub) => Math.abs(s.t1 - s.t0);
      const sorted = [...g.subs].sort((a, b) => span(b) - span(a));
      const kept: Sub[] = [];
      for (const s of sorted) {
        const m0 = Math.min(s.t0, s.t1), m1 = Math.max(s.t0, s.t1);
        const covered = kept.some(k => {
          const b0 = Math.min(k.t0, k.t1), b1 = Math.max(k.t0, k.t1);
          return b0 <= m0 + 1e-9 && b1 >= m1 - 1e-9;
        });
        if (covered) arcDropped.add(s); else kept.push(s);
      }
    }
  }
  const keptSubs: Sub[] = [];
  for (let i = 0; i < uniq.length; i++) {
    const s = uniq[i];
    if (arcDropped.has(s)) continue;
    if (s.e.type !== 'L') { keptSubs.push(s); continue; }
    const [a0, a1] = along(s);
    let covered = false;
    for (let j = 0; j < uniq.length && !covered; j++) {
      if (j === i) continue;
      const o = uniq[j];
      if (o.e.type !== 'L' || o.e.axis !== s.e.axis || Math.abs(o.e.at - s.e.at) > 1e-9) continue;
      if (o.e.dx !== s.e.dx || o.e.dy !== s.e.dy) continue;
      const [b0, b1] = along(o);
      const lo = Math.min(b0, b1), hi = Math.max(b0, b1);
      const mine = Math.min(a0, a1), hi2 = Math.max(a0, a1);
      const longer = hi - lo > hi2 - mine + 1e-9;
      const same = Math.abs((hi - lo) - (hi2 - mine)) <= 1e-9;
      if (lo <= mine + 1e-9 && hi >= hi2 - 1e-9 && (longer || (same && j < i))) covered = true;
    }
    if (!covered) keptSubs.push(s);
  }
  const outMap = new Map<string, Sub[]>();
  for (const s of keptSubs) {
    const arr = outMap.get(s.v0.k);
    if (arr) arr.push(s);
    else outMap.set(s.v0.k, [s]);
  }
  const loops: Sub[][] = [];
  for (const s0 of keptSubs) {
    if (s0.consumed) continue;
    const start = outMap.get(s0.v0.k)!;
    start.splice(start.indexOf(s0), 1);
    s0.consumed = true;
    const loop = [s0];
    let cur = s0;
    let guard = 0;
    while (true) {
      if (++guard > 100000) throw new Error('runaway outline trace from ' + s0.v0.k);
      const startK = cur.v1.k;
      const outs = outMap.get(startK) || [];
      if (!outs.length) {
        if (startK !== s0.v0.k) {
          // vertex balance diagnostic: in-degree vs out-degree across all subs
          const inDeg = new Map<string, number>(), outDeg = new Map<string, number>();
          for (const s of uniq) {
            outDeg.set(s.v0.k, (outDeg.get(s.v0.k) || 0) + 1);
            inDeg.set(s.v1.k, (inDeg.get(s.v1.k) || 0) + 1);
          }
          const bad: string[] = [];
          for (const [k, od] of outDeg) {
            const id = inDeg.get(k) || 0;
            if (id !== od) bad.push(k);
          }
          for (const [k, id] of inDeg) if (!outDeg.has(k) && id !== 0) bad.push(k);
          const detail: string[] = [];
          for (const s of uniq) {
            if (bad.includes(s.v0.k) || bad.includes(s.v1.k)) {
              detail.push(`${s.e.type}${s.e.type === 'L' ? `@${s.e.axis}${s.e.at}` : `c(${s.e.cx},${s.e.cy})r${s.e.r}`} ${s.v0.x},${s.v0.y}->${s.v1.x},${s.v1.y} comp${s.comp}`);
            }
          }
          const rawDetail: string[] = [];
          for (const e of edges) {
            for (const sp of e.splits) {
              if (bad.some(k => Math.abs(Math.round(sp.p.x * 1e5) - parseInt(k)) < 2 && Math.abs(Math.round(sp.p.y * 1e5) - parseInt(k.split(':')[1])) < 2)) {
                rawDetail.push(`${e.type}${e.type === 'L' ? `(${e.ax},${e.ay})->(${e.bx},${e.by})` : `c(${e.cx},${e.cy})r${e.r}`} pi${e.pi} split t=${sp.t} at ${sp.p.x},${sp.p.y}`);
              }
            }
          }
          throw new Error('outline trace break at ' + startK + ' | bad vertices: ' + bad.slice(0, 8).join(' ')
            + ' | subs: ' + detail.slice(0, 10).join('  ')
            + ' | rawsplits: ' + rawDetail.slice(0, 10).join('  '));
        }
        break;
      }
      const ni = chooseNext(cur, outs);
      outs.splice(outs.indexOf(ni), 1);
      ni.consumed = true;
      loop.push(ni);
      cur = ni;
    }
    loops.push(loop);
  }
  return loops;
}

// stage-2 capping map: sharp-union vertex -> [lenPrev, lenNext] (Manhattan
// lengths along the uncut outline). Stage-2 radii must be capped by the SHARP
// segment lengths — cut-loop segments are shortened by stage-1 arcs and would
// under-round (figma rounds against the pre-cut outline).
function sharpSegMap(loopsSharp: Sub[][]): Map<string, [number, number]> {
  const map = new Map<string, [number, number]>();
  for (const subs of loopsSharp) {
    const n = subs.length;
    const verts: Vert[] = [];
    for (let i = 0; i < n; i++) {
      const s = subs[i], p = subs[(i - 1 + n) % n];
      const cross = p.ed[0] * s.sd[1] - p.ed[1] * s.sd[0];
      const dot = p.ed[0] * s.sd[0] + p.ed[1] * s.sd[1];
      if (Math.abs(cross) > 1e-9 || dot < 0) verts.push(s.v0);
    }
    if (verts.length < 2) continue;
    const m = verts.length;
    for (let i = 0; i < m; i++) {
      const v = verts[i], prev = verts[(i - 1 + m) % m], next = verts[(i + 1) % m];
      map.set(Math.round(v.x * 2) + ':' + Math.round(v.y * 2), [
        Math.abs(v.x - prev.x) + Math.abs(v.y - prev.y),
        Math.abs(next.x - v.x) + Math.abs(next.y - v.y),
      ]);
    }
  }
  return map;
}

type Extent = { dir: [number, number]; len: number };

// stage-1 arc extent index: for each cut, the directions it consumes along its
// shape edges: cut (x,y) into (ix,iy) consumes (ix,0) and (0,iy), length r
function extentMap(adds: ResolvedShape[]): Map<string, Extent[]> {
  const map = new Map<string, Extent[]>();
  for (const s of adds) {
    for (const c of s.cuts) {
      const k = Math.round(c.x * 2) + ':' + Math.round(c.y * 2);
      if (!map.has(k)) map.set(k, []);
      if (c.ix) map.get(k)!.push({ dir: [c.ix, 0], len: c.r });
      if (c.iy) map.get(k)!.push({ dir: [0, c.iy], len: c.r });
    }
  }
  return map;
}

type AnalyticLine = { axis: 'v' | 'h'; at: number };

// analytic lines the straight boundary runs can lie on (deduped by position
// so run merging can rely on object identity)
function straightLines(adds: ResolvedShape[]): AnalyticLine[] {
  const lines: AnalyticLine[] = [];
  const seen = new Map<string, AnalyticLine>();
  const push = (axis: 'v' | 'h', at: number) => {
    const k = axis + Math.round(at * 100);
    if (!seen.has(k)) { const ln = { axis, at }; seen.set(k, ln); lines.push(ln); }
  };
  for (const s of adds) {
    push('v', s.x0); push('v', s.x1);
    push('h', s.y0); push('h', s.y1);
  }
  return lines;
}

function dedupCircles(adds: ResolvedShape[]): Cut[] {
  const circles: Cut[] = [];
  const seen = new Set<string>();
  for (const s of adds) for (const c of s.cuts) {
    const k = Math.round(c.cx * 100) + ':' + Math.round(c.cy * 100) + ':' + Math.round(c.r * 100);
    if (!seen.has(k)) { seen.add(k); circles.push(c); }
  }
  return circles;
}

type RunBase = {
  v0: Vert; v1: Vert; subs: Sub[]; sweep: number;
  dout: [number, number]; din: [number, number];
};
type LineRun = RunBase & { type: 'line'; line: AnalyticLine };
type ArcRun = RunBase & { type: 'arc'; cut: Cut };
type Run = LineRun | ArcRun;
type RunInfo = { type: 'line'; line: AnalyticLine } | { type: 'arc'; cut: Cut };

// merge one loop's boundary sub-segments into runs: straight runs (bound to an
// exact analytic line) and arc runs (bound to a stage-1 notch circle, with the
// exact clockwise sweep accumulated from its sub-arcs — no side ambiguity)
function loopRuns(subs: Sub[], adds: ResolvedShape[]): Run[] {
  const lines = straightLines(adds);
  const circles = dedupCircles(adds);
  const bind = (sub: Sub): RunInfo => {
    if (sub.e.type === 'L') {
      const e = sub.e as LineEdge;
      const line = lines.find(ln => ln.axis === e.axis && Math.abs(ln.at - e.at) < 1e-9);
      if (!line) throw new Error('boundary line not in analytic set: ' + e.axis + ' ' + e.at);
      return { type: 'line', line };
    }
    const e = sub.e as ArcEdge;
    const cut = circles.find(c => Math.abs(c.cx - e.cx) < 1e-9 && Math.abs(c.cy - e.cy) < 1e-9 && c.r === e.r);
    if (!cut) throw new Error('boundary circle not in analytic set: ' + e.cx + ',' + e.cy);
    return { type: 'arc', cut };
  };
  const sameTail = (run: Run, sub: Sub, info: RunInfo): boolean => {
    if (run.type !== info.type) return false;
    const lastSub = run.subs[run.subs.length - 1];
    if (run.type === 'line') {
      const le = lastSub.e as LineEdge, se = sub.e as LineEdge;
      return run.line === (info as LineRun).line && le.dx === se.dx && le.dy === se.dy;
    }
    return run.cut === (info as ArcRun).cut;
  };
  const runs: Run[] = [];
  for (const sub of subs) {
    const info = bind(sub);
    const last = runs[runs.length - 1];
    if (last && sameTail(last, sub, info)) {
      last.subs.push(sub);
      last.v1 = sub.v1;
      if (info.type === 'arc') last.sweep += sub.t1 - sub.t0;
    } else {
      runs.push(Object.assign(info, {
        v0: sub.v0, v1: sub.v1,
        subs: [sub],
        sweep: info.type === 'arc' ? sub.t1 - sub.t0 : 0,
      }) as Run);
    }
  }
  // merge across the loop seam (the walk can start mid-run). Line runs merge
  // only when traversed in the same direction: an out-and-back pair on one
  // line is real topology (a seam sliver) whose junction vertex caps stage-2
  // fallback radii.
  if (runs.length > 1) {
    const first = runs[0], last = runs[runs.length - 1];
    const s0 = first.subs[0], sl = last.subs[last.subs.length - 1];
    const same = last.type === first.type && (last.type === 'line'
      ? last.line === (first as LineRun).line && (sl.e as LineEdge).dx === (s0.e as LineEdge).dx && (sl.e as LineEdge).dy === (s0.e as LineEdge).dy
      : last.cut === (first as ArcRun).cut);
    if (same) {
      first.v0 = last.v0;
      first.subs = last.subs.concat(first.subs);
      if (first.type === 'arc') first.sweep += last.sweep;
      runs.pop();
    }
  }
  for (const r of runs) {
    r.dout = r.subs[0].sd;
    r.din = r.subs[r.subs.length - 1].ed;
  }
  return runs;
}

function f(v: number): number { return Math.round(v * 100) / 100; }

// cubic bezier(s) for a circular arc from angle a0 sweeping dd (signed, may
// exceed a quarter turn; chunked in <=90 degree beziers)
function arcTo(cx: number, cy: number, r: number, a0: number, dd: number): string {
  const chunks = Math.max(1, Math.ceil(Math.abs(dd) / HPI));
  let out = '';
  let a = a0;
  for (let k = 0; k < chunks; k++) {
    const b = a0 + (dd * (k + 1)) / chunks;
    const kk = (4 / 3) * Math.tan((b - a) / 4);
    const c1x = cx + r * (Math.cos(a) - kk * Math.sin(a)), c1y = cy + r * (Math.sin(a) + kk * Math.cos(a));
    const c2x = cx + r * (Math.cos(b) + kk * Math.sin(b)), c2y = cy + r * (Math.sin(b) - kk * Math.cos(b));
    out += `C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(cx + r * Math.cos(b))} ${f(cy + r * Math.sin(b))}`;
    a = b;
  }
  return out;
}

type Round = { r: number; center: Pt; pa: Pt; pb: Pt; arcSide?: 'prev' | 'next' };

// exact geometry for one loop: apply stage-2 rounding, emit the path commands.
// `S` is the global radius token value.
function emitLoopV(runs: Run[], S: number, sharpSegs: Map<string, [number, number]> | undefined, extents: Map<string, Extent[]> | undefined, vFit: Map<string, number> | undefined): string {
  const m = runs.length;
  const vert = runs.map(r => r.v0);
  const P = (k: number): Vert => vert[((k % m) + m) % m];

  // stage-2 rounding at straight-straight vertices, plus fitted fillets at
  // arc-line vertices (vFit entries only)
  const round: (Round | null)[] = new Array(m).fill(null);
  for (let k = 0; k < m; k++) {
    const eP = runs[(k - 1 + m) % m], eN = runs[k];
    const arcP = eP.type === 'arc', arcN = eN.type === 'arc';
    if (arcP !== arcN) {
      // fitted fillet at an arc-line vertex: tangent to the line run and to
      // the wall through the vertex perpendicular to the arc's tangent
      const v = vert[k];
      const fitted = vFit && vFit.get(Math.round(v.x) + ',' + Math.round(v.y));
      if (!Number.isFinite(fitted)) continue;
      const arcRun = (eP.type === 'arc' ? eP : eN) as ArcRun;
      const lineRun = (eP.type === 'arc' ? eN : eP) as LineRun;
      const line = lineRun.line;
      const run = arcRun;
      const dout = eN.dout, din = eP.din;
      const into = [-din[0] + dout[0], -din[1] + dout[1]];
      if (Math.abs(Math.hypot(into[0], into[1]) - Math.SQRT2) > 0.1) continue;
      const r = fitted as number;
      const center = { x: v.x + into[0] * r, y: v.y + into[1] * r };
      const pb = line.axis === 'v' ? { x: line.at, y: center.y } : { x: center.x, y: line.at };
      const cut = run.cut;
      // foot on the arc: intersection of the two circles within the sweep
      const dx = center.x - cut.cx, dy = center.y - cut.cy;
      const d = Math.hypot(dx, dy);
      if (d < 1e-9 || d > cut.r + r || d < Math.abs(cut.r - r)) continue;
      const a = (d * d + cut.r * cut.r - r * r) / (2 * d);
      const h = Math.sqrt(Math.max(0, cut.r * cut.r - a * a));
      const mx = cut.cx + (dx * a) / d, my = cut.cy + (dy * a) / d;
      const px = (-dy / d) * h, py = (dx / d) * h;
      const cands: [number, number][] = [[mx + px, my + py], [mx - px, my - py]];
      const startV = vert[arcP ? (k - 1 + m) % m : k];
      const a0 = Math.atan2(startV.y - cut.cy, startV.x - cut.cx);
      let pick: { x: number; y: number; dsw: number } | null = null;
      for (const [qx, qy] of cands) {
        const qa = Math.atan2(qy - cut.cy, qx - cut.cx);
        let dsw = run.sweep >= 0 ? qa - a0 : a0 - qa;
        dsw = ((dsw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        if (dsw <= Math.abs(run.sweep) + 1e-9 && (pick === null || dsw > pick.dsw)) pick = { x: qx, y: qy, dsw };
      }
      if (!pick) continue;
      round[k] = { r, center, pa: { x: pick.x, y: pick.y }, pb, arcSide: arcP ? 'prev' : 'next' };
      continue;
    }
    if (eP.type !== 'line' || eN.type !== 'line') continue;
    if (eP.line.axis === eN.line.axis) continue;
    const v = vert[k];
    const din = eP.din, dout = eN.dout;
    const pv = P(k - 1), nx = P(k + 1);
    const rawPrev = Math.abs(v.x - pv.x) + Math.abs(v.y - pv.y);
    const rawNext = Math.abs(nx.x - v.x) + Math.abs(nx.y - v.y);
    // cap against the SHARP segment length (figma rounds against the pre-cut
    // outline), with stage-1 arc extents consumed from the far end
    const capLen = (len: number, dir: [number, number]): number => {
      const farKey = Math.round((v.x + dir[0] * len) * 2) + ':' + Math.round((v.y + dir[1] * len) * 2);
      let rem = len;
      for (const ee of (extents && extents.get(farKey)) || []) {
        if (ee.dir[0] === -dir[0] && ee.dir[1] === -dir[1]) rem -= ee.len;
      }
      return Math.max(0, rem);
    };
    const key = Math.round(v.x * 2) + ':' + Math.round(v.y * 2);
    const sharp = sharpSegs && sharpSegs.get(key);
    let r: number;
    if (sharp) {
      r = Math.min(S, Math.min(sharp[0] / 2, capLen(sharp[0], din)), Math.min(sharp[1] / 2, capLen(sharp[1], dout)));
    } else {
      r = Math.min(S, rawPrev / 2, rawNext / 2);
    }
    // the feet must land inside the adjacent cut-loop segments for the path
    // to stay continuous (jogs on degenerate grids can carry a far-away
    // sharp key; the local fit wins)
    r = Math.min(r, rawPrev, rawNext);
    const fitted = vFit && vFit.get(Math.round(v.x) + ',' + Math.round(v.y));
    if (Number.isFinite(fitted)) r = fitted as number;
    if (r < 1) continue;
    const into = [-din[0] + dout[0], -din[1] + dout[1]];
    const center = { x: v.x + into[0] * r, y: v.y + into[1] * r };
    const pa = eP.line.axis === 'v' ? { x: eP.line.at, y: center.y } : { x: center.x, y: eP.line.at };
    const pb = eN.line.axis === 'v' ? { x: eN.line.at, y: center.y } : { x: center.x, y: eN.line.at };
    round[k] = { r, center, pa, pb };
  }

  // emit: for each run, walk from its stage-2 start foot (or vertex) to its end
  let d = '';
  for (let k = 0; k < m; k++) {
    const e = runs[k];
    const startV = vert[k], endV = vert[(k + 1) % m];
    const startRound = round[k], endRound = round[(k + 1) % m];
    if (e.type === 'line') {
      let from: Pt = startRound ? { x: startRound.pb.x, y: startRound.pb.y } : { x: startV.x, y: startV.y };
      let to: Pt = endRound
        ? (endRound.arcSide === 'next' ? { x: endRound.pb.x, y: endRound.pb.y } : { x: endRound.pa.x, y: endRound.pa.y })
        : { x: endV.x, y: endV.y };
      // project onto the line for exactness
      if (e.line.axis === 'v') { from.x = e.line.at; to.x = e.line.at; }
      else { from.y = e.line.at; to.y = e.line.at; }
      d += (k === 0 ? `M${f(from.x)} ${f(from.y)}` : `L${f(from.x)} ${f(from.y)}`);
      d += `L${f(to.x)} ${f(to.y)}`;
      if (endRound) {
        const filEnd = endRound.arcSide === 'next' ? endRound.pa : endRound.pb;
        const a0 = Math.atan2(to.y - endRound.center.y, to.x - endRound.center.x);
        const a1 = Math.atan2(filEnd.y - endRound.center.y, filEnd.x - endRound.center.x);
        let dd = a1 - a0;
        while (dd > Math.PI) dd -= 2 * Math.PI;
        while (dd < -Math.PI) dd += 2 * Math.PI;
        d += arcTo(endRound.center.x, endRound.center.y, endRound.r, a0, dd);
      }
    } else {
      // arc runs carry their exact clockwise sweep from the arrangement
      const cut = e.cut;
      let startPoint: Pt = startV;
      let aStart = Math.atan2(startV.y - cut.cy, startV.x - cut.cx);
      let sweep = e.sweep;
      if (startRound && startRound.arcSide === 'next') {
        startPoint = startRound.pa;
        aStart = Math.atan2(startPoint.y - cut.cy, startPoint.x - cut.cx);
      }
      const endFillet = endRound && endRound.arcSide === 'prev' ? endRound : null;
      if (endFillet) {
        const aEnd = Math.atan2(endFillet.pa.y - cut.cy, endFillet.pa.x - cut.cx);
        let used = sweep >= 0 ? aEnd - aStart : aStart - aEnd;
        used = ((used % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        sweep = sweep >= 0 ? used : -used;
      }
      d += (k === 0 ? `M${f(startPoint.x)} ${f(startPoint.y)}` : `L${f(startPoint.x)} ${f(startPoint.y)}`);
      d += arcTo(cut.cx, cut.cy, cut.r, aStart, sweep);
      if (endFillet) {
        const a0f = Math.atan2(endFillet.pa.y - endFillet.center.y, endFillet.pa.x - endFillet.center.x);
        const a1f = Math.atan2(endFillet.pb.y - endFillet.center.y, endFillet.pb.x - endFillet.center.x);
        let dd = a1f - a0f;
        while (dd > Math.PI) dd -= 2 * Math.PI;
        while (dd < -Math.PI) dd += 2 * Math.PI;
        d += arcTo(endFillet.center.x, endFillet.center.y, endFillet.r, a0f, dd);
      }
    }
  }
  return d + 'Z';
}

function unionPath(charSpec: CharSpec, X: Mapper, Y: Mapper, R: Radii): string {
  if (charSpec.subs && charSpec.subs.length) throw new Error('adds-only spec: subs are not supported');
  // per-setting hand-fitted data from the reference exports: "i.corner"
  // overrides a piece's disc radius, "i.rect"/"i.corners" reshape a piece,
  // "v:x,y" pins a stage-2 vertex radius
  const fitAll = charSpec.fit && charSpec.fit[R.S + ',' + R.L];
  const discFit: ShapeFit[] = [];
  const vFit = new Map<string, number>();
  for (const [k, v] of Object.entries(fitAll || {})) {
    let m = /^(\d+)\.(tl|tr|br|bl)$/.exec(k);
    if (m) { (discFit[+m[1]] ??= {})[m[2] as CornerKey] = v as number; continue; }
    m = /^(\d+)\.rect$/.exec(k);
    if (m) { (discFit[+m[1]] ??= {})._rect = v as Partial<Rect>; continue; }
    m = /^(\d+)\.corners$/.exec(k);
    if (m) { (discFit[+m[1]] ??= {})._corners = v as Corners; continue; }
    if (k.startsWith('v:')) { vFit.set(k.slice(2), v as number); continue; }
  }
  const adds = charSpec.adds.map((s, i) => resolveShape(s, X, Y, R, discFit[i]));
  // coincident corners of different pieces are one visual corner: same
  // position AND same quadrant resolve to the max radius. Per-piece edge
  // clamps otherwise diverge them on stretched grids, leaving thin white
  // slivers between the two notch arcs (opposite quadrants at one position
  // stay independent — those are genuinely different corners).
  const cornerMax = new Map<string, number>();
  for (const p of adds) {
    for (const key of ['tl', 'tr', 'br', 'bl'] as const) {
      if (!p[key]) continue;
      const [ix, iy] = INTO[key];
      const x = ix > 0 ? p.x0 : p.x1, y = iy > 0 ? p.y0 : p.y1;
      const k = Math.round(x * 2) + ':' + Math.round(y * 2) + ':' + ix + ',' + iy;
      if (p[key] > (cornerMax.get(k) || 0)) cornerMax.set(k, p[key]);
    }
  }
  for (const p of adds) {
    for (const key of ['tl', 'tr', 'br', 'bl'] as const) {
      if (!p[key]) continue;
      const [ix, iy] = INTO[key];
      const x = ix > 0 ? p.x0 : p.x1, y = iy > 0 ? p.y0 : p.y1;
      const k = Math.round(x * 2) + ':' + Math.round(y * 2) + ':' + ix + ',' + iy;
      const mx = cornerMax.get(k);
      if (mx !== undefined && mx > p[key]) p[key] = mx;
    }
  }
  attachCuts(adds);
  const sharpSegs = sharpSegMap(buildLoops(adds, true));
  const extents = extentMap(adds);
  const parts: string[] = [];
  for (const loop of buildLoops(adds, false)) {
    const runs = loopRuns(loop, adds);
    parts.push(emitLoopV(runs, R.S, sharpSegs, extents, vFit));
  }
  return parts.join(' ');
}

// path-only API: every consumer wraps the ink in its own svg, so the path
// is the real product; renderSvg below is the document wrapper for callers
// that want a full <svg>
function charPath(charSpec: CharSpec, ux: number[], uy: number[], radii: Radii = RADII): string {
  if (!radii || !Number.isFinite(radii.S) || !Number.isFinite(radii.L)) throw new Error('radii must be {S, L} in px');
  return unionPath(charSpec, makeMapper(ux), makeMapper(uy), radii);
}

function renderSvg(charSpec: CharSpec, ux: number[], uy: number[], radii: Radii = RADII): string {
  const W = ux[ux.length - 1], H = uy[uy.length - 1];
  const d = charPath(charSpec, ux, uy, radii);
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">\n<path d="${d}" fill="black"/>\n</svg>\n`;
}

export { RADII, makeMapper, renderSvg, resolveShape, charPath, progression };
