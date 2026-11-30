'use strict';

// True-design rebuild: recover the constituent rounded rects of a glyph from the
// original path GEOMETRY (arcs + line coordinates), not greedy raster cover.
// Design constraints: every rect edge sits on a grid line or mid-grid line
// (multiple of 0.5 units), corner tokens 'S'(30px)/'L'(100px) only, minimal count.

const fs = require('fs');
const { outline } = require('./extract');
const { rasterize } = require('./raster');
const { renderSvg } = require('./render');
const lib = require('./charlib');

const ROOT = '/home/zain_chen/kiyo-n-zane/obese-type/chars';
const GRID_DIR = 'uniform-grid';

// Arc → corner token: pick the token whose clamp reproduces the decoded radius.
// r >= 60 can only be L; r = 30 could be S exact or L clamped — prefer S.
function tokenFor(a, wpx, hpx) {
  const r = a.rx;
  const clamp = t => Math.min(t === 'L' ? 100 : 30, wpx / 2, hpx / 2);
  if (Math.abs(clamp('S') - r) <= 2.5 && r < 60) return 'S';
  if (Math.abs(clamp('L') - r) <= 2.5) return 'L';
  return null;
}

function unit(v, lines) {
  for (let k = 0; k < lines.length - 1; k++) {
    if (v >= lines[k] - 0.6 && v <= lines[k + 1] + 0.6) {
      const u = k + (v - lines[k]) / (lines[k + 1] - lines[k]);
      return Math.round(u * 8) / 8; // legal edges: multiples of 0.5; snap tiny noise
    }
  }
  return null;
}

// Decode original + classify each arc convex (add corner) / concave (sub corner)
// by sampling the raster at the arc center.
async function facts(ch, gridName) {
  gridName = gridName || 'uniform';
  const grids = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8')).grids;
  const g = grids[gridName === 'uniform' ? 'uniform-grid' : gridName];
  const svg = lib.originalSvg(ch, gridName);
  const o = outline(svg);
  const rast = await rasterize(svg);
  const mat = (x, y) => rast[Math.min(59, Math.floor(y / 15)) * 40 + Math.min(39, Math.floor(x / 15))] / 255 >= 0.55;
  const arcs = o.arcs.map(a => ({ ...a, convex: mat(a.center.x, a.center.y) }));
  return { ch, svg, arcs, vx: o.vx, hy: o.hy, ux: g.x, uy: g.y };
}

// Legal line positions in px: grid lines + midpoints.
function legal(ux, uy) {
  const xs = [], ys = [];
  for (let k = 0; k < ux.length - 1; k++) { xs.push(ux[k], (ux[k] + ux[k + 1]) / 2); }
  xs.push(ux[ux.length - 1]);
  for (let k = 0; k < uy.length - 1; k++) { ys.push(uy[k], (uy[k] + uy[k + 1]) / 2); }
  ys.push(uy[uy.length - 1]);
  return { xs, ys };
}

// Rect candidates pinned by a convex arc: the arc's corner is one rect corner;
// the far edges range over legal lines strictly beyond the corner, interior side.
function addCandidates(f) {
  const { xs, ys } = legal(f.ux, f.uy);
  const out = [];
  for (const a of f.arcs.filter(a => a.convex)) {
    const sx = Math.sign(a.center.x - a.corner.x), sy = Math.sign(a.center.y - a.corner.y);
    for (const farX of xs) {
      for (const farY of ys) {
        const x0 = sx > 0 ? a.corner.x : farX, x1 = sx > 0 ? farX : a.corner.x;
        const y0 = sy > 0 ? a.corner.y : farY, y1 = sy > 0 ? farY : a.corner.y;
        if (x1 - x0 < 20 || y1 - y0 < 20) continue;
        const u0 = unit(x0, f.ux), u1 = unit(x1, f.ux), v0 = unit(y0, f.uy), v1 = unit(y1, f.uy);
        if (u0 === null || u1 === null || v0 === null || v1 === null || u1 <= u0 || v1 <= v0) continue;
        const wpx = x1 - x0, hpx = y1 - y0;
        const corners = {};
        let pinned = 0;
        for (const key of ['tl', 'tr', 'br', 'bl']) {
          const kx = key === 'tl' || key === 'bl' ? x0 : x1;
          const ky = key === 'tl' || key === 'tr' ? y0 : y1;
          const hit = f.arcs.find(b => b.convex &&
            Math.abs(b.corner.x - kx) <= 2 && Math.abs(b.corner.y - ky) <= 2 &&
            Math.sign(b.center.x - b.corner.x) === (kx === x0 ? 1 : -1) &&
            Math.sign(b.center.y - b.corner.y) === (ky === y0 ? 1 : -1));
          if (hit) {
            const t = tokenFor(hit, wpx, hpx);
            if (!t) { corners[key] = null; continue; }
            corners[key] = t;
            if (hit.corner.x === a.corner.x && hit.corner.y === a.corner.y) pinned++;
          }
        }
        out.push({ rect: { x0: u0, x1: u1, y0: v0, y1: v1 }, corners, pinned, arc: a });
      }
    }
  }
  return out;
}

// Sub candidates from concave arcs, same logic (a sub's visible corner bites the outline).
function subCandidates(f) {
  const { xs, ys } = legal(f.ux, f.uy);
  const out = [];
  for (const a of f.arcs.filter(a => !a.convex)) {
    const sx = Math.sign(a.center.x - a.corner.x), sy = Math.sign(a.center.y - a.corner.y);
    for (const farX of xs) {
      for (const farY of ys) {
        const x0 = sx > 0 ? a.corner.x : farX, x1 = sx > 0 ? farX : a.corner.x;
        const y0 = sy > 0 ? a.corner.y : farY, y1 = sy > 0 ? farY : a.corner.y;
        if (x1 - x0 < 20 || y1 - y0 < 20) continue;
        const u0 = unit(x0, f.ux), u1 = unit(x1, f.ux), v0 = unit(y0, f.uy), v1 = unit(y1, f.uy);
        if (u0 === null || u1 === null || v0 === null || v1 === null || u1 <= u0 || v1 <= v0) continue;
        const wpx = x1 - x0, hpx = y1 - y0;
        const corners = {};
        for (const key of ['tl', 'tr', 'br', 'bl']) {
          const kx = key === 'tl' || key === 'bl' ? x0 : x1;
          const ky = key === 'tl' || key === 'tr' ? y0 : y1;
          const hit = f.arcs.find(b => !b.convex &&
            Math.abs(b.corner.x - kx) <= 2 && Math.abs(b.corner.y - ky) <= 2);
          if (hit) {
            const t = tokenFor(hit, wpx, hpx);
            if (t) corners[key] = t;
          }
        }
        out.push({ rect: { x0: u0, x1: u1, y0: v0, y1: v1 }, corners });
      }
    }
  }
  return out;
}

// Full verification of a candidate spec against the original.
async function verify(ch, charSpec, gridName) {
  gridName = gridName || 'uniform';
  const iou = await lib.pixelIou(ch, gridName, charSpec);
  const f = await facts(ch, gridName);
  // arcs the spec declares (corner token -> corner position + clamped radius); the
  // renderer draws these as chords, so decode the spec instead of the rendered path
  const rendArcs = [];
  const X = v => v, u2px = (u, lines) => {
    const k = Math.floor(u);
    return k === lines.length - 1 ? lines[k] : lines[k] + (u - k) * (lines[k + 1] - lines[k]);
  };
  for (const listName of ['adds', 'subs']) {
    for (const s of charSpec[listName] || []) {
      const x0 = u2px(s.rect.x0, f.ux), x1 = u2px(s.rect.x1, f.ux);
      const y0 = u2px(s.rect.y0, f.uy), y1 = u2px(s.rect.y1, f.uy);
      const w = x1 - x0, h = y1 - y0;
      const c = s.corners || {};
      for (const key of ['tl', 'tr', 'br', 'bl']) {
        if (!c[key]) continue;
        const kx = key === 'tl' || key === 'bl' ? x0 : x1;
        const ky = key === 'tl' || key === 'tr' ? y0 : y1;
        const r = Math.min(c[key] === 'L' ? 100 : 30, w / 2, h / 2);
        const rec = { x: Math.round(kx * 10) / 10, y: Math.round(ky * 10) / 10, r: Math.round(r * 10) / 10 };
        if (!rendArcs.some(b => Math.abs(b.x - rec.x) <= 3 && Math.abs(b.y - rec.y) <= 3)) rendArcs.push(rec);
      }
    }
  }
  const strictMissing = f.arcs.filter(a => !rendArcs.some(b =>
    Math.abs(b.x - a.corner.x) <= 3 && Math.abs(b.y - a.corner.y) <= 3 && Math.abs(b.r - a.rx) <= 2));
  const strictExtra = rendArcs.filter(b => !f.arcs.some(a =>
    Math.abs(b.x - a.corner.x) <= 3 && Math.abs(b.y - a.corner.y) <= 3 && Math.abs(b.r - a.rx) <= 2));
  const st = await lib.structure(ch, gridName, charSpec);
  const lingering = st.rend.comps.length !== st.orig.comps.length || st.rend.thin.length > st.orig.thin.length;
  const badEdges = [];
  for (const listName of ['adds', 'subs']) {
    for (const s of charSpec[listName] || []) {
      for (const k of ['x0', 'x1']) {
        const u = s.rect[k];
        if (Math.abs(u * 2 - Math.round(u * 2)) > 1e-6) badEdges.push({ shape: listName, edge: k, u });
      }
      for (const k of ['y0', 'y1']) {
        const u = s.rect[k];
        if (Math.abs(u * 2 - Math.round(u * 2)) > 1e-6) badEdges.push({ shape: listName, edge: k, u });
      }
    }
  }
  const joints = lib.joints(charSpec.adds).length + lib.joints(charSpec.subs || []).length;
  // joints are the true construction (renderer is single-path, seam-free) — reported, not gating
  return { iou, strictMissing, strictExtra, lingering, joints, badEdges, ok: iou >= 0.9995 && !strictMissing.length && !strictExtra.length && !lingering && !badEdges.length };
}
verify.n = 0;

module.exports = { facts, legal, addCandidates, subCandidates, verify, tokenFor };
