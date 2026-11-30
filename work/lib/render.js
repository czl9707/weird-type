'use strict';

// Spec model:
// char = { adds: [{rect, corners}], subs: [{rect, corners}] }
// rect = { x0, x1, y0, y1 } in grid units; corners = { tl, tr, br, bl } each 'S' | 'L' | undefined
// Render: the glyph region (union of adds minus subs) is computed by x-scanline with
// exact interval arithmetic and emitted as ONE path of consistently-wound pieces whose
// curved edges are true kappa-bezier arcs. Single-path output means the rasterizer
// computes coverage once — compositing several antialiased shapes (separate paths, or
// a mask over a fill) multiplies coverages wherever shapes share an edge, which shows
// as gray ghost hairlines around cuts at fractional display scales.

const RADII = { S: 30, L: 100 };

function makeMapper(lines) {
  if (!Array.isArray(lines) || lines.length < 2) throw new Error('grid boundaries: need >= 2 values');
  for (let k = 0; k < lines.length; k++) {
    if (!Number.isFinite(lines[k])) throw new Error('grid boundary not finite at ' + k);
    if (k > 0 && lines[k] <= lines[k - 1]) throw new Error('grid boundaries must strictly increase');
  }
  return function uToPx(u) {
    if (!Number.isFinite(u) || u < 0 || u > lines.length - 1) throw new Error('unit out of range: ' + u);
    const k = Math.floor(u);
    if (k === lines.length - 1) return lines[k];
    return lines[k] + (u - k) * (lines[k + 1] - lines[k]);
  };
}

function clampToken(token, w, h) {
  if (!token) return 0;
  return Math.min(RADII[token], w / 2, h / 2);
}

// A resolved shape in px: straight rect + per-corner clamped radii.
function resolveShape(shape, X, Y) {
  const r = shape.rect;
  for (const k of ['x0', 'x1', 'y0', 'y1']) {
    if (!Number.isFinite(r[k])) throw new Error('rect.' + k + ' not finite: ' + r[k]);
  }
  const x0 = X(r.x0), x1 = X(r.x1), y0 = Y(r.y0), y1 = Y(r.y1);
  if (x1 <= x0 || y1 <= y0) throw new Error('rect not increasing after mapping');
  const w = x1 - x0, h = y1 - y0;
  const c = shape.corners || {};
  for (const key of ['tl', 'tr', 'br', 'bl']) {
    if (c[key] !== undefined && c[key] !== 'S' && c[key] !== 'L') throw new Error('bad corner token: ' + key + '=' + c[key]);
  }
  const snap = v => (v >= 1 ? v : 0); // sub-pixel radii render as sharp corners
  return {
    x0, x1, y0, y1,
    tl: snap(clampToken(c.tl, w, h)), tr: snap(clampToken(c.tr, w, h)),
    br: snap(clampToken(c.br, w, h)), bl: snap(clampToken(c.bl, w, h)),
  };
}

// Boundary endpoint at column x: { y, arc } where arc describes the circle when the
// boundary is a corner arc (null on straight sections).
function boundaryAt(s, x, top) {
  if (x < s.x0 - 1e-9 || x > s.x1 + 1e-9) return null;
  const rl = top ? s.tl : s.bl, rr = top ? s.tr : s.br;
  if (x < s.x0 + rl - 1e-9) {
    const cx = s.x0 + rl, dx = cx - x;
    const cy = top ? s.y0 + rl : s.y1 - rl;
    return { y: cy + (top ? -1 : 1) * Math.sqrt(Math.max(0, rl * rl - dx * dx)), arc: { cx, cy, r: rl, flip: !top } };
  }
  if (x > s.x1 - rr + 1e-9) {
    const cx = s.x1 - rr, dx = x - cx;
    const cy = top ? s.y0 + rr : s.y1 - rr;
    return { y: cy + (top ? -1 : 1) * Math.sqrt(Math.max(0, rr * rr - dx * dx)), arc: { cx, cy, r: rr, flip: !top } };
  }
  return { y: top ? s.y0 : s.y1, arc: null };
}

function shapeSpan(s, x) {
  const t = boundaryAt(s, x, true), b = boundaryAt(s, x, false);
  return t === null || b === null ? null : { top: t, bot: b };
}

// Covered intervals carry endpoint provenance so curved edges can be emitted as arcs.
function coveredAt(x, adds, subs) {
  const addIv = [], subIv = [];
  for (const s of adds) {
    const sp = shapeSpan(s, x);
    if (sp) addIv.push(sp);
  }
  for (const s of subs) {
    const sp = shapeSpan(s, x);
    if (sp) subIv.push(sp);
  }
  return subtractIntervals(mergeIntervals(addIv), mergeIntervals(subIv));
}

function mergeIntervals(list) {
  const sorted = list.slice().sort((a, b) => a.top.y - b.top.y);
  const out = [];
  for (const iv of sorted) {
    if (out.length && iv.top.y <= out[out.length - 1].bot.y + 1e-9) {
      if (iv.bot.y > out[out.length - 1].bot.y) out[out.length - 1].bot = iv.bot;
    } else out.push(iv);
  }
  return out;
}

function subtractIntervals(base, cuts) {
  let out = base.slice();
  for (const cut of cuts) {
    const next = [];
    for (const iv of out) {
      if (cut.bot.y <= iv.top.y + 1e-9 || cut.top.y >= iv.bot.y - 1e-9) { next.push(iv); continue; }
      if (cut.top.y > iv.top.y + 1e-9) next.push({ top: iv.top, bot: cut.top });
      if (cut.bot.y < iv.bot.y - 1e-9) next.push({ top: cut.bot, bot: iv.bot });
    }
    out = next;
  }
  return out;
}

function sameArc(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return Math.abs(a.cx - b.cx) < 1e-6 && Math.abs(a.cy - b.cy) < 1e-6 && Math.abs(a.r - b.r) < 1e-6;
}

function f(v) { return Math.round(v * 100) / 100; }

// True circular arc between two same-circle endpoints as a cubic with the exact
// kappa control length for the angular span; straight line otherwise.
function edgePath(p0, p1) {
  if (!p0.arc || !p1.arc) return `L${f(p1.x)} ${f(p1.y)}`;
  const { cx, cy, r } = p0.arc;
  const a0 = Math.atan2(p0.y - cy, p0.x - cx);
  const a1 = Math.atan2(p1.y - cy, p1.x - cx);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const k = (4 / 3) * Math.tan(Math.abs(d) / 4);
  const s = Math.sign(d);
  const c1x = p0.x + k * r * -Math.sin(a0) * s, c1y = p0.y + k * r * Math.cos(a0) * s;
  const c2x = p1.x - k * r * -Math.sin(a1) * s, c2y = p1.y - k * r * Math.cos(a1) * s;
  return `C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p1.x)} ${f(p1.y)}`;
}

// Emit one covered piece spanning [xa, xb] whose interval structure matches at both
// ends. If a boundary's governing source changes between the ends (shapes crossing
// mid-strip), bisect — strip boundaries from the event list make this rare.
function emitRegion(xa, xb, ivA, ivB, adds, subs, depth) {
  if (xb - xa < 1e-6 || depth > 24) return;
  if (ivA.length === ivB.length) {
    let ok = true;
    for (let k = 0; k < ivA.length; k++) {
      if (!sameArc(ivA[k].top.arc, ivB[k].top.arc) || !sameArc(ivA[k].bot.arc, ivB[k].bot.arc)) { ok = false; break; }
      // straight edges (no arc) must share their y across the piece; a jump means a
      // governing-shape change mid-piece and the ends cannot be joined by one quad
      if ((!ivA[k].top.arc && Math.abs(ivA[k].top.y - ivB[k].top.y) > 1e-9) ||
          (!ivA[k].bot.arc && Math.abs(ivA[k].bot.y - ivB[k].bot.y) > 1e-9)) { ok = false; break; }
    }
    if (ok) {
      for (let k = 0; k < ivA.length; k++) parts.push(piecePath(xa, xb, ivA[k], ivB[k]));
      return;
    }
  }
  const xm = (xa + xb) / 2;
  const ivM = coveredAt(xm, adds, subs);
  emitRegion(xa, xm, ivA, ivM, adds, subs, depth + 1);
  emitRegion(xm, xb, ivM, ivB, adds, subs, depth + 1);
}

function piecePath(xa, xb, a, b) {
  let d = `M${f(xa)} ${f(a.top.y)}`;
  d += `L${f(xa)} ${f(a.bot.y)}`;
  d += edgePath({ x: xa, y: a.bot.y, arc: a.bot.arc }, { x: xb, y: b.bot.y, arc: b.bot.arc });
  d += `L${f(xb)} ${f(b.top.y)}`;
  d += edgePath({ x: xb, y: b.top.y, arc: b.top.arc }, { x: xa, y: a.top.y, arc: a.top.arc });
  d += 'Z';
  return d;
}

const parts = [];
function unionPath(charSpec, X, Y) {
  parts.length = 0;
  const adds = charSpec.adds.map(s => resolveShape(s, X, Y));
  const subs = (charSpec.subs || []).map(s => resolveShape(s, X, Y));
  const all = adds.concat(subs);
  const events = new Set();
  for (const s of all) {
    events.add(s.x0); events.add(s.x1);
    if (s.tl) events.add(s.x0 + s.tl);
    if (s.bl) events.add(s.x0 + s.bl);
    if (s.tr) events.add(s.x1 - s.tr);
    if (s.br) events.add(s.x1 - s.br);
  }
  const lo = Math.min(...all.map(s => s.x0)), hi = Math.max(...all.map(s => s.x1));
  const xs = [...events].filter(x => x >= lo - 1e-9 && x <= hi + 1e-9).sort((a, b) => a - b);
  if (process.env.DEBUG_XS) console.error('XS', xs.join(' '), '| shapes', JSON.stringify(all));

  let open = null; // { xa, iv }
  for (let i = 0; i + 1 < xs.length; i++) {
    const xa = xs[i], xb = xs[i + 1];
    if (xb - xa < 1e-9) continue;
    const iv = coveredAt(xa + 1e-7, adds, subs);
    const same = open && open.iv.length === iv.length && open.iv.every((o, k) =>
      Math.abs(o.top.y - iv[k].top.y) < 1e-9 && Math.abs(o.bot.y - iv[k].bot.y) < 1e-9 &&
      sameArc(o.top.arc, iv[k].top.arc) && sameArc(o.bot.arc, iv[k].bot.arc));
    if (same) continue; // strip adds nothing new; the flush at the next change covers it
    if (open) {
      const ivEnd = coveredAt(xb - 1e-7, adds, subs);
      emitRegion(open.xa, xb, open.iv, ivEnd, adds, subs, 0);
    }
    open = { xa, iv };
  }
  if (open) {
    const last = xs[xs.length - 1];
    emitRegion(open.xa, last, open.iv, coveredAt(last - 1e-7, adds, subs), adds, subs, 0);
  }
  return parts.join(' ');
}

function renderSvg(charSpec, ux, uy) {
  const X = makeMapper(ux), Y = makeMapper(uy);
  const W = ux[ux.length - 1], H = uy[uy.length - 1];
  const d = unionPath(charSpec, X, Y);
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">\n<path d="${d}" fill="black"/>\n</svg>\n`;
}

module.exports = { RADII, makeMapper, renderSvg };
