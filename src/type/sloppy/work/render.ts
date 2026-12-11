'use strict';

// Tangent-arc renderer for the sloppy type.
//
// Spec model: char = [{ nodes: [{ col, row, dir }] }] — closed node loops on a
// lattice of circles (the JSON carries extra per-path display fields; only
// nodes matter here). Every consecutive pair of nodes joins by the exact
// bitangent line under their wrap directions, and each node carries a
// circular arc from its incoming tangent point to its outgoing one; a loop
// compiles to one path. Inner loops are counters — render the char's loops as
// ONE path with fill-rule="evenodd" so they punch holes (compositing several
// antialiased shapes multiplies coverages at shared edges and produces gray
// ghost hairlines at fractional display scales).
//
// Grid model: the grid is CELLS — boundaries xs/ys (strictly increasing,
// spanning the box edge to edge) define the cells, and each cell holds one
// circle at its center, radius factor × min(cell width, cell height). The
// rules to draw are the interior boundaries (the grid shows bounding boxes,
// obese-style), never the circle-center axes. At max scaling the edge
// circles touch the box border (scale ceiling 0.48 < 0.5 leaves a hair of
// clearance). Validity: adjacent centers sit d = (w_i + w_j)/2 apart while
// r_i + r_j ≤ 0.48·(w_i + w_j) = 0.96·d, so no pair ever overlaps or
// degenerates the bitangent. Emphasis is enlarge-only: each circle's scale
// interpolates from factor toward R_MAX weighted by its relative cell size
// (u = m / mMax) — big cells fatten first, uniform cells grow uniformly,
// nothing ever drops below its base radius. The boundary progression
// follows the obese quadratic ((N + i·step)², fattest cells on the side
// away from the cursor).

export type Dir = 'CW' | 'CCW';
export type SloppyNode = { col: number; row: number; dir: Dir };
export type SloppyPathSpec = { nodes: SloppyNode[] };
export type SloppyCharSpec = SloppyPathSpec[];
export type Circle = { col: number; row: number; key: string; x: number; y: number; r: number };

const TWO_PI = Math.PI * 2;
const EPS = 1e-6;

// overlap-safe scale ceiling: two adjacent circles at R_MAX sum to 0.96 ×
// their point spacing, and 0.48 < 0.5 keeps every circle inside its cell,
// leaving a margin at every factor/emphasis setting
export const R_MAX = 0.48;

// ripple wave floor: the rest state sits at the R_MAX ceiling; the passing
// wave shrinks each circle toward WAVE_MIN × cell size, so ripples read as
// dips in the ink. Smaller sums only loosen the bitangent bound, so every
// ripple state stays valid.
export const WAVE_MIN = 0.2;

// obese progression constants (tuned: N=150, X_MAX=40 — matches
// progression() in src/type/obese/work/render.ts)
const N0 = 150;
const X_MAX = 40;
export const CHAR_ROWS = 4;

type Pt = { x: number; y: number };

// exact bitangent of two circles under wrap dirs s = ±1 (CW = 1): the line
// touching both circles so that a path wrapping c1 CW / c2 CCW stays on-in /
// on-out. Valid iff |r2·s2 − r1·s1| < d; at contact the tangent degenerates.
function computeBitangent(c1: Circle, dir1: Dir, c2: Circle, dir2: Dir) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  if (d < EPS) return { valid: false };

  const s1 = dir1 === 'CW' ? 1 : -1;
  const s2 = dir2 === 'CW' ? 1 : -1;

  const H = c2.r * s2 - c1.r * s1;
  if (Math.abs(H) > d - 1e-4) return { valid: false };

  const theta = Math.atan2(dy, dx);
  const phi = theta - Math.asin(Math.max(-1, Math.min(1, H / d)));

  const px = -Math.sin(phi);
  const py = Math.cos(phi);

  const p1 = { x: c1.x + c1.r * -s1 * px, y: c1.y + c1.r * -s1 * py };
  const p2 = { x: c2.x + c2.r * -s2 * px, y: c2.y + c2.r * -s2 * py };

  return {
    valid: true,
    p1,
    p2,
    angle1: Math.atan2(-s1 * py, -s1 * px),
    angle2: Math.atan2(-s2 * py, -s2 * px),
    phi,
  };
}

function getCircleAt(circles: Circle[], col: number, row: number): Circle | null {
  return circles.find((c) => c.col === col && c.row === row) ?? null;
}

// one closed node loop → path d, or !valid when any bitangent degenerates
export function compileClosedLoop(nodes: SloppyNode[], circles: Circle[]) {
  if (!nodes || nodes.length < 2) return { valid: false, d: '', arcs: [] as unknown[] };

  // a loop that visits one circle twice is the circle itself
  if (nodes.length === 2 && nodes[0].col === nodes[1].col && nodes[0].row === nodes[1].row) {
    const c = getCircleAt(circles, nodes[0].col, nodes[0].row);
    if (!c) return { valid: false, d: '', arcs: [] as unknown[] };

    const sweepFlag = nodes[0].dir === 'CW' ? 1 : 0;
    const xLeft = (c.x - c.r).toFixed(3);
    const xRight = (c.x + c.r).toFixed(3);
    const yMid = c.y.toFixed(3);
    const rStr = c.r.toFixed(3);

    const d = `M ${xRight} ${yMid} A ${rStr} ${rStr} 0 1 ${sweepFlag} ${xLeft} ${yMid} A ${rStr} ${rStr} 0 1 ${sweepFlag} ${xRight} ${yMid} Z`;
    return { valid: true, isSingleCircle: true, d, edges: [] as unknown[], arcs: [] as unknown[] };
  }

  type TNode = SloppyNode & { circle: Circle };
  const resolved: (TNode | null)[] = nodes.map((n) => {
    const circle = getCircleAt(circles, n.col, n.row);
    return circle ? { ...n, circle } : null;
  });
  if (resolved.some((r) => r === null)) return { valid: false, d: '', arcs: [] as unknown[] };
  const typed = resolved as TNode[];

  const edgeCount = typed.length - 1;
  const segments: { from: TNode; to: TNode; bt: ReturnType<typeof computeBitangent> }[] = [];

  for (let i = 0; i < edgeCount; i++) {
    const from = typed[i];
    const to = typed[i + 1];
    const bt = computeBitangent(from.circle, from.dir, to.circle, to.dir);
    if (!bt.valid) return { valid: false, d: '', arcs: [] as unknown[] };
    segments.push({ from, to, bt });
  }

  const cmds: string[] = [];
  const arcs: unknown[] = [];

  cmds.push(`M ${segments[0].bt.p1!.x.toFixed(3)} ${segments[0].bt.p1!.y.toFixed(3)}`);

  for (let i = 0; i < edgeCount; i++) {
    const seg = segments[i];
    const nextSeg = segments[(i + 1) % edgeCount];
    const node = seg.to;
    const c = node.circle;

    cmds.push(`L ${seg.bt.p2!.x.toFixed(3)} ${seg.bt.p2!.y.toFixed(3)}`);

    const aIn = seg.bt.angle2!;
    const aOut = nextSeg.bt.angle1!;
    const delta =
      node.dir === 'CW'
        ? ((aOut - aIn) % TWO_PI + TWO_PI) % TWO_PI
        : ((aIn - aOut) % TWO_PI + TWO_PI) % TWO_PI;

    const midAngle = node.dir === 'CW' ? aIn + delta * 0.5 : aIn - delta * 0.5;

    arcs.push({
      nodeIndex: (i + 1) % edgeCount,
      circle: c,
      dir: node.dir,
      aIn,
      aOut,
      delta,
      midPoint: {
        x: c.x + c.r * Math.cos(midAngle),
        y: c.y + c.r * Math.sin(midAngle),
      },
    });

    if (delta > 1e-4 && Math.abs(delta - TWO_PI) > 1e-4) {
      const largeArcFlag = delta > Math.PI ? 1 : 0;
      const sweepFlag = node.dir === 'CW' ? 1 : 0;
      cmds.push(`A ${c.r.toFixed(3)} ${c.r.toFixed(3)} 0 ${largeArcFlag} ${sweepFlag} ${nextSeg.bt.p1!.x.toFixed(3)} ${nextSeg.bt.p1!.y.toFixed(3)}`);
    }
  }

  cmds.push('Z');

  return { valid: true, isSingleCircle: false, d: cmds.join(' '), edges: [] as unknown[], arcs };
}

// all loop d strings for one char, empty when any loop fails to compile
export function compileChar(charPaths: SloppyPathSpec[], circles: Circle[]): { valid: boolean; ds: string[] } {
  const ds: string[] = [];
  for (const p of charPaths) {
    const compiled = compileClosedLoop(p.nodes, circles);
    if (!compiled.valid) return { valid: false, ds: [] };
    ds.push(compiled.d);
  }
  return { valid: true, ds };
}

// char col extent: highest node col + 1 (M/W 5, most 4)
export function extentOf(charSpec: SloppyCharSpec): number {
  let maxCol = 0;
  for (const p of charSpec) for (const n of p.nodes) if (n.col > maxCol) maxCol = n.col;
  return maxCol + 1;
}

function checkBoundaries(lines: number[], name: string): void {
  if (!Array.isArray(lines) || lines.length < 2) throw new Error(name + ': need >= 2 boundaries');
  for (let k = 0; k < lines.length; k++) {
    if (!Number.isFinite(lines[k])) throw new Error(name + ' boundary not finite at ' + k);
    if (k > 0 && lines[k] <= lines[k - 1]) throw new Error(name + ' boundaries must strictly increase');
  }
}

// warped grid boundaries [0..total] for `cols` cells: quadratic weights
// (N + i·step)² normalized to total; |off| in [0, 1] sets the step (0 =
// uniform), and off > 0 reverses the weights so the fattest cells land on
// the side away from the cursor's side — same quadratic as the obese grid
// progression (src/type/obese/work/render.ts, progression()). Returns
// cols + 1 boundaries spanning [0, total].
export function makeLattice(cols: number, off: number, warp: number, total: number): number[] {
  if (!Number.isInteger(cols) || cols < 1) throw new Error('lattice cols: need >= 1');
  if (!Number.isFinite(off) || off < -1 || off > 1) throw new Error('lattice offset out of [-1, 1]: ' + off);
  if (!Number.isFinite(warp) || warp < 0) throw new Error('lattice warp: ' + warp);
  if (!Number.isFinite(total) || total <= 0) throw new Error('lattice total: ' + total);
  const step = X_MAX * warp * Math.abs(off);
  let w = Array.from({ length: cols }, (_, i) => (N0 + i * step) ** 2);
  if (off > 0) w.reverse();
  const sum = w.reduce((a, b) => a + b, 0);
  const b = [0];
  for (let i = 0; i < cols; i++) b.push(b[i] + (w[i] * total) / sum);
  return b;
}

// one circle per grid cell, centered in it: r = factor × min(cell width,
// cell height), emphasis enlarging toward R_MAX weighted by relative cell
// size (enlarge only — the scale never drops below the base factor). The
// scale ceiling keeps every circle inside its own cell (≤ 0.48 < 0.5 of it)
// and every adjacent pair valid.
export function makeLatticeCircles(xs: number[], ys: number[], factor: number, emphasis: number): Circle[] {
  checkBoundaries(xs, 'xs');
  checkBoundaries(ys, 'ys');
  if (!Number.isFinite(factor) || factor <= 0 || factor > R_MAX) throw new Error('factor out of (0, ' + R_MAX + ']: ' + factor);
  if (!Number.isFinite(emphasis) || emphasis < 0 || emphasis > 1) throw new Error('emphasis out of [0, 1]: ' + emphasis);

  const cols = xs.length - 1;
  const rows = ys.length - 1;
  const ms: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      ms.push(Math.min(xs[i + 1] - xs[i], ys[j + 1] - ys[j]));
    }
  }
  const mMax = Math.max(...ms);
  const circles: Circle[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const m = ms[j * cols + i];
      const u = m / mMax;
      const scale = factor + (R_MAX - factor) * emphasis * u;
      circles.push({
        col: i,
        row: j,
        key: i + ',' + j,
        x: (xs[i] + xs[i + 1]) / 2,
        y: (ys[j] + ys[j + 1]) / 2,
        r: m * scale,
      });
    }
  }
  return circles;
}
