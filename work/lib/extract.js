'use strict';

// Distill one glyph SVG into a spec: parts (rects + holes) in grid units with corner tokens.
//
// Model: char = union of parts; each part = add-rect with rounded corners + subtract-rects
// (holes/slots, rendered via evenodd; a slot may share an edge with its host rect).
// Figma's inverse corners at boolean junctions fall out of rounded subtract-corners.
//
// Pipeline: ratio raster -> arc classification (center sample: convex/inverse) ->
// subtraction regions (empty components touched by inverse arcs, or enclosed) ->
// subtraction cover + arc assignment -> host growth -> material cover -> part arc assignment.

const { parseSubpaths } = require('./svg-path');

const K = 0.5522847498;
const Q = 15, COLS = 40, ROWS = 60;
const TRACE = 0.02, HALF = 0.5, FILL = 0.55;

function tangentDir(p0, c1) { const dx = c1.x - p0.x, dy = c1.y - p0.y; const l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; }
function lineIntersect(p1, d1, p2, d2) {
  const det = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / det;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}
function q15(v) { return Math.round(v / Q) * Q; }

// Outline analysis: quarter-arc corners + axis-aligned line coordinates.
function outline(svgString) {
  const d = svgString.match(/ d="([^"]+)"/)[1];
  const subpaths = parseSubpaths(d);
  const arcs = [];
  const vx = new Map(); // x -> [yMin,yMax] vertical line spans
  const hy = new Map();
  const addV = (x, y0, y1) => { const k = q15(x); const s = vx.get(k) || [1e9, -1e9]; s[0] = Math.min(s[0], y0, y1); s[1] = Math.max(s[1], y0, y1); vx.set(k, s); };
  const addH = (y, x0, x1) => { const k = q15(y); const s = hy.get(k) || [1e9, -1e9]; s[0] = Math.min(s[0], x0, x1); s[1] = Math.max(s[1], x0, x1); hy.set(k, s); };
  for (const sp of subpaths) {
    for (const s of sp.segs) {
      if (s.type === 'line') {
        if (Math.abs(s.from.x - s.to.x) < 0.01) addV(s.from.x, s.from.y, s.to.y);
        else if (Math.abs(s.from.y - s.to.y) < 0.01) addH(s.from.y, s.from.x, s.to.x);
        else throw new Error('diagonal line in outline');
      } else {
        const d1 = tangentDir(s.from, s.c1), d2 = tangentDir(s.to, s.c2);
        const l1 = Math.hypot(s.c1.x - s.from.x, s.c1.y - s.from.y);
        const l2 = Math.hypot(s.c2.x - s.to.x, s.c2.y - s.to.y);
        const h1 = Math.abs(d1.x) >= Math.abs(d1.y);
        const rx = (h1 ? l1 : l2) / K;
        const ry = (h1 ? l2 : l1) / K;
        const corner = lineIntersect(s.from, d1, s.to, d2);
        if (rx >= 8 && corner) {
          // arc center: offset from corner toward the horizontal/vertical tangent points
          const px = h1 ? s.from : s.to;
          const py = h1 ? s.to : s.from;
          const cx = corner.x + Math.sign(px.x - corner.x) * rx;
          const cy = corner.y + Math.sign(py.y - corner.y) * ry;
          arcs.push({
            corner: { x: q15(corner.x), y: q15(corner.y) },
            center: { x: Math.round(cx), y: Math.round(cy) },
            rx: Math.round(rx), ry: Math.round(ry),
          });
        }
        addV(s.from.x, s.from.y, s.from.y); addV(s.to.x, s.to.y, s.to.y);
        addH(s.from.y, s.from.x, s.from.x); addH(s.to.y, s.to.x, s.to.x);
      }
    }
  }
  // drop sliver arcs that duplicate a bigger arc near the same corner
  const kept = [];
  for (const a of arcs.sort((a, b) => b.rx - a.rx)) {
    if (!kept.some(k => Math.abs(k.corner.x - a.corner.x) <= Q && Math.abs(k.corner.y - a.corner.y) <= Q)) kept.push(a);
  }
  return { arcs: kept, vx, hy };
}

const ratio = (rast, c, r) => rast[r * COLS + c] / 255;

// label connected components of empty (<TRACE) cells; return labels + component cell lists
function emptyComponents(rast) {
  const isEmpty = (c, r) => ratio(rast, c, r) < TRACE;
  const label = new Int16Array(COLS * ROWS).fill(-1);
  const comps = [];
  for (let r0 = 0; r0 < ROWS; r0++) for (let c0 = 0; c0 < COLS; c0++) {
    if (!isEmpty(c0, r0) || label[r0 * COLS + c0] !== -1) continue;
    const id = comps.length;
    const cells = [];
    const stack = [[c0, r0]];
    label[r0 * COLS + c0] = id;
    while (stack.length) {
      const [c, r] = stack.pop();
      cells.push([c, r]);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
        if (!isEmpty(nc, nr) || label[nr * COLS + nc] !== -1) continue;
        label[nr * COLS + nc] = id;
        stack.push([nc, nr]);
      }
    }
    comps.push({ cells, touchesBorder: cells.some(([c, r]) => c === 0 || r === 0 || c === COLS - 1 || r === ROWS - 1) });
  }
  return comps;
}

function arcsAt(arcs, x, y) {
  return arcs.filter(a => a.corner.x === x && a.corner.y === y);
}

// Is cell [c0,c1]x[r0,r1] fully inside the corner square of arc `a` at rect corner (cx,cy)?
// Such cells are rendered by the candidate's own arc (material = disk side for convex,
// disk side for subtraction corners), so they must not disqualify the candidate.
function pureCutCell(a, cx, cy, x0, x1, y0, y1, c0, c1, r0, r1) {
  if (a.corner.x !== cx || a.corner.y !== cy) return false;
  const r = Math.max(a.rx, a.ry);
  const ix = cx === x0 ? 1 : -1;
  const iy = cy === y0 ? 1 : -1;
  const lox = Math.min(cx, cx + ix * r), hix = Math.max(cx, cx + ix * r);
  const loy = Math.min(cy, cy + iy * r), hiy = Math.max(cy, cy + iy * r);
  for (const px of [c0 * Q, c1 * Q]) {
    for (const py of [r0 * Q, r1 * Q]) {
      if (px < lox || px > hix || py < loy || py > hiy) return false;
    }
  }
  return true;
}

// Greedy cover of `target` cells; candidate legal if every covered cell is ok(), except
// Does rect own this arc: corner position + interior direction + clamp all match.
function ownsArc(rect, a) {
  const [x0, x1, y0, y1] = rect;
  const ix = Math.sign(a.center.x - a.corner.x), iy = Math.sign(a.center.y - a.corner.y);
  const key = a.corner.x === x0 ? (a.corner.y === y0 ? 'tl' : a.corner.y === y1 ? 'bl' : null)
    : a.corner.x === x1 ? (a.corner.y === y0 ? 'tr' : a.corner.y === y1 ? 'br' : null) : null;
  if (!key) return false;
  const inw = { tl: [1, 1], tr: [-1, 1], br: [-1, -1], bl: [1, -1] }[key];
  if (inw[0] !== ix || inw[1] !== iy) return false;
  const w = x1 - x0, h = y1 - y0;
  const token = a.rx >= 60 ? 'L' : 'S';
  return Math.abs(Math.min(token === 'L' ? 100 : 30, w / 2, h / 2) - a.rx) <= 2.5;
}

// cells that are pure arc cuts of an arc exactly at one of the candidate's corners.
// forbidden: Map cellIndex -> arc; a candidate may only cover such a cell if it owns
// the arc at the corresponding corner (pureCutCell), else the arc's cut would be filled.
// ownArcs: candidates earn a large bonus for owning not-yet-owned arcs, which steers
// the tiling toward the designed rectangles.
function coverCells(target, ok, coordX, coordY, arcs, forbidden, ownArcs) {
  const chosen = [];
  const owned = new Set();
  const cands = [];
  for (const x0 of coordX) for (const x1 of coordX) {
    if (x1 <= x0) continue;
    for (const y0 of coordY) for (const y1 of coordY) {
      if (y1 <= y0) continue;
      const c0 = x0 / Q, c1 = x1 / Q, r0 = y0 / Q, r1 = y1 / Q;
      if (c1 > COLS || r1 > ROWS || !Number.isInteger(c0) || !Number.isInteger(c1) || !Number.isInteger(r0) || !Number.isInteger(r1)) continue;
      let n = 0, bad = false;
      for (let r = r0; r < r1 && !bad; r++) for (let c = c0; c < c1; c++) {
        if (ok(c, r) && !(forbidden && forbidden.has(r * COLS + c))) { n++; continue; }
        let cut = false;
        for (const cx of [x0, x1]) for (const cy of [y0, y1]) {
          for (const a of arcsAt(arcs, cx, cy)) {
            if (pureCutCell(a, cx, cy, x0, x1, y0, y1, c, c + 1, r, r + 1)) { cut = true; break; }
          }
          if (cut) break;
        }
        if (!cut) { bad = true; break; }
      }
      if (!bad && n > 0) cands.push({ px: [x0, x1, y0, y1], n });
    }
  }
  if (ownArcs) for (const cand of cands) {
    cand.owns = ownArcs.filter(a => !owned.has(a) && ownsArc(cand.px, a));
  }
  const remaining = new Set(target.map(([c, r]) => r * COLS + c));
  while (remaining.size) {
    let best = null, bestScore = -1;
    for (const cand of cands) {
      const [x0, x1, y0, y1] = cand.px;
      const c0 = x0 / Q, c1 = x1 / Q, r0 = y0 / Q, r1 = y1 / Q;
      let score = 0;
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
        if (remaining.has(r * COLS + c)) score++;
      }
      if (ownArcs) score += cand.owns.filter(a => !owned.has(a)).length * 100000;
      if (score > bestScore) { bestScore = score; best = cand; }
    }
    if (!best || bestScore <= 0) {
      const sample = [...remaining].slice(0, 40).map(i => `(${i % COLS},${Math.floor(i / COLS)})`);
      throw new Error('cover stuck, ' + remaining.size + ' cells left: ' + sample.join(' '));
    }
    if (process.env.DBG2) console.log('    pick', JSON.stringify(best.px), 'cov', bestScore % 100000, 'owns', ownArcs ? JSON.stringify(best.owns.map(a=>[a.corner.x,a.corner.y,a.rx])) : 'n/a');
    chosen.push(best.px);
    if (ownArcs) for (const a of best.owns) owned.add(a);
    const [x0, x1, y0, y1] = best.px;
    const c0 = x0 / Q, c1 = x1 / Q, r0 = y0 / Q, r1 = y1 / Q;
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) remaining.delete(r * COLS + c);
  }
  return chosen;
}

function pxToUnit(px, lines) {
  if (px <= lines[0]) return 0;
  for (let k = 0; k < lines.length - 1; k++) {
    if (px === lines[k]) return k;
    if (px > lines[k] && px < lines[k + 1]) return k + (px - lines[k]) / (lines[k + 1] - lines[k]);
  }
  return lines.length - 1;
}

// Assign arcs to nearest rect corner; extend rect to corner; token S/L; verify clamp.
function assignCorners(items, arcs) {
  const warnings = [];
  for (const item of items) item.corners = item.corners || {};
  for (const a of arcs) {
    const ax = a.corner.x, ay = a.corner.y;
    let best = null, bestDist = 1e9;
    for (const item of items) {
      const [x0, x1, y0, y1] = item.rect;
      for (const cx of [x0, x1]) for (const cy of [y0, y1]) {
        const dist = Math.abs(cx - ax) + Math.abs(cy - ay);
        if (dist < bestDist) { bestDist = dist; best = { item, cx, cy }; }
      }
    }
    if (!best || bestDist > Q * 2) {
      warnings.push(`arc (${ax},${ay}) r=${a.rx}: no rect corner within ${bestDist}`);
      continue;
    }
    const r = best.item.rect;
    if (ax < r[0]) r[0] = ax;
    if (ax > r[1]) r[1] = ax;
    if (ay < r[2]) r[2] = ay;
    if (ay > r[3]) r[3] = ay;
    const [x0, x1, y0, y1] = r;
    const key = ax === x0 ? (ay === y0 ? 'tl' : 'bl') : (ay === y0 ? 'tr' : 'br');
    const token = a.rx >= 60 ? 'L' : 'S';
    if (best.item.corners[key] !== undefined && best.item.corners[key] !== token) {
      warnings.push(`corner (${ax},${ay}): ${key} reassigned`);
    }
    best.item.corners[key] = token;
    const wpx = x1 - x0, hpx = y1 - y0;
    const expected = Math.min(token === 'L' ? 100 : 30, wpx / 2, hpx / 2);
    if (Math.abs(expected - a.rx) > 1.5) {
      warnings.push(`corner (${ax},${ay}) r=${a.rx}: clamp gives ${Math.round(expected * 10) / 10} (w=${wpx} h=${hpx})`);
    }
  }
  return warnings;
}

// For each subtraction, grow a host rect outward (nearest grid lines first) while every
// cell is material or inside some subtraction. Returns host rect or null.
function growHost(subRects, allSubs, coordX, coordY, rast) {
  let [x0, x1, y0, y1] = subRects.rect;
  const ok = (c, r) => {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    const px = c * Q + Q / 2, py = r * Q + Q / 2;
    if (ratio(rast, c, r) >= TRACE) return true;
    return allSubs.some(s => {
      const [a, b, e, f] = s.rect;
      return px >= a && px <= b && py >= e && py <= f;
    });
  };
  const legal = () => {
    for (let r = y0 / Q; r < y1 / Q; r++) for (let c = x0 / Q; c < x1 / Q; c++) {
      if (!ok(c, r)) return false;
    }
    return true;
  };
  if (!legal()) return null;
  for (;;) { const next = coordY.find(v => v < y0); if (next === undefined) break; const old = y0; y0 = next; if (!legal()) { y0 = old; break; } }
  for (;;) { const next = [...coordY].reverse().find(v => v > y1); if (next === undefined) break; const old = y1; y1 = next; if (!legal()) { y1 = old; break; } }
  for (;;) { const next = coordX.find(v => v < x0); if (next === undefined) break; const old = x0; x0 = next; if (!legal()) { x0 = old; break; } }
  for (;;) { const next = [...coordX].reverse().find(v => v > x1); if (next === undefined) break; const old = x1; x1 = next; if (!legal()) { x1 = old; break; } }
  return [x0, x1, y0, y1];
}

async function extractGlyph(svgString, rast, ux, uy) {
  const { outline } = require('./extract');
  const { arcs, vx, hy } = outline(svgString);
  const coordX = [...new Set([...vx.keys(), ...ux])].sort((a, b) => a - b);
  const coordY = [...new Set([...hy.keys(), ...uy])].sort((a, b) => a - b);
  const warnings = [];

  // classify arcs: material at the arc center -> convex, else inverse
  for (const a of arcs) {
    const c = Math.min(COLS - 1, Math.max(0, Math.floor(a.center.x / Q)));
    const r = Math.min(ROWS - 1, Math.max(0, Math.floor(a.center.y / Q)));
    a.inverse = ratio(rast, c, r) < TRACE;
  }

  // subtraction regions: empty components touched by an inverse arc, or fully enclosed
  const comps = emptyComponents(rast);
  const subs = [];
  const inverseArcs = arcs.filter(a => a.inverse);
  for (const comp of comps) {
    const touched = comp.cells.some(([c, r]) => {
      const px = c * Q + Q / 2, py = r * Q + Q / 2;
      return inverseArcs.some(a => Math.abs(px - a.corner.x) <= Math.max(a.rx, a.ry) + Q && Math.abs(py - a.corner.y) <= Math.max(a.rx, a.ry) + Q);
    });
    if (!touched && comp.touchesBorder) continue;
    let c0 = 1e9, c1 = -1, r0 = 1e9, r1 = -1;
    for (const [c, r] of comp.cells) {
      c0 = Math.min(c0, c); c1 = Math.max(c1, c + 1);
      r0 = Math.min(r0, r); r1 = Math.max(r1, r + 1);
    }
    const bbox = [c0 * Q, c1 * Q, r0 * Q, r1 * Q];
    // arcs that shape this region: any arc whose corner square (toward its center)
    // overlaps the component's cells — convex island corners bound notches too
    const compCells = new Set(comp.cells.map(([c, r]) => r * COLS + c));
    const compArcs = arcs.filter(a => {
      const r = Math.max(a.rx, a.ry);
      const ix = Math.sign(a.center.x - a.corner.x), iy = Math.sign(a.center.y - a.corner.y);
      const lox = Math.min(a.corner.x, a.corner.x + ix * r) - Q / 2, hix = Math.max(a.corner.x, a.corner.x + ix * r) + Q / 2;
      const loy = Math.min(a.corner.y, a.corner.y + iy * r) - Q / 2, hiy = Math.max(a.corner.y, a.corner.y + iy * r) + Q / 2;
      return comp.cells.some(([c, r]) => {
        const px = c * Q + Q / 2, py = r * Q + Q / 2;
        return px >= lox && px <= hix && py >= loy && py <= hiy;
      });
    });
    subs.push({ rect: bbox, arcs: compArcs });
  }
  if (!subs.length && inverseArcs.length) {
    warnings.push('inverse arcs but no subtraction regions found');
  }

  // cover subtraction regions (<HALF cells, arc-exempt), then assign their arcs
  const subItems = [];
  if (subs.length) {
    const subOk = (c, r) => ratio(rast, c, r) < HALF;
    for (const s of subs) {
      const [x0, x1, y0, y1] = s.rect;
      // cells inside an arc's corner square are rendered by the arc owner's own rounding
      const inArcSquare = (c, r) => {
        const px = c * Q + Q / 2, py = r * Q + Q / 2;
        return s.arcs.some(a => {
          const rr = Math.max(a.rx, a.ry);
          const ix = Math.sign(a.center.x - a.corner.x), iy = Math.sign(a.center.y - a.corner.y);
          const lox = Math.min(a.corner.x, a.corner.x + ix * rr), hix = Math.max(a.corner.x, a.corner.x + ix * rr);
          const loy = Math.min(a.corner.y, a.corner.y + iy * rr), hiy = Math.max(a.corner.y, a.corner.y + iy * rr);
          return px >= lox && px <= hix && py >= loy && py <= hiy;
        });
      };
      const cells = [];
      for (let r = y0 / Q; r < y1 / Q; r++) for (let c = x0 / Q; c < x1 / Q; c++) {
        if (subOk(c, r) && !inArcSquare(c, r)) cells.push([c, r]);
      }
      const rects = coverCells(cells, subOk, coordX, coordY, s.arcs); if (process.env.DBG) console.log("subcover", JSON.stringify(s.rect), "->", JSON.stringify(rects));
      const items = rects.map(px => ({ rect: px, corners: {} }));
      warnings.push(...assignCorners(items, s.arcs));
      subItems.push(...items);
    }
  }

  const inSub = (c, r) => {
    const px = c * Q + Q / 2, py = r * Q + Q / 2;
    return subItems.some(s => {
      const [x0, x1, y0, y1] = s.rect;
      return px >= x0 && px <= x1 && py >= y0 && py <= y1;
    });
  };

  // convex arc cut cells: strictly-empty cells fully inside the corner square and fully
  // outside the disk. An add candidate may cover one ONLY if it owns the arc at that
  // corner — this forbids big overlapping tiles and forces the designed decomposition.
  function pureCutArcCells(a) {
    const rr = Math.max(a.rx, a.ry);
    const ix = Math.sign(a.center.x - a.corner.x), iy = Math.sign(a.center.y - a.corner.y);
    const lox = Math.min(a.corner.x, a.corner.x + ix * rr), hix = Math.max(a.corner.x, a.corner.x + ix * rr);
    const loy = Math.min(a.corner.y, a.corner.y + iy * rr), hiy = Math.max(a.corner.y, a.corner.y + iy * rr);
    const out = [];
    for (let r = Math.max(0, Math.floor(loy / Q)); r < Math.min(ROWS, Math.ceil(hiy / Q)); r++) {
      for (let c = Math.max(0, Math.floor(lox / Q)); c < Math.min(COLS, Math.ceil(hix / Q)); c++) {
        // fully inside square, fully outside disk, strictly empty
        let inside = true;
        for (const px of [c * Q, (c + 1) * Q]) {
          for (const py of [r * Q, (r + 1) * Q]) {
            if (px < lox || px > hix || py < loy || py > hiy) inside = false;
            const dx = px - a.center.x, dy = py - a.center.y;
            if (dx * dx + dy * dy <= rr * rr) inside = false;
          }
        }
        if (inside && ratio(rast, c, r) < FILL) out.push(r * COLS + c);
      }
    }
    return out;
  }
  const forbidden = new Map();
  for (const a of arcs.filter(a => !a.inverse)) {
    for (const idx of pureCutArcCells(a)) {
      if (!forbidden.has(idx)) forbidden.set(idx, a);
    }
  }

  // material target: material cells outside subtractions; legality is strict (>=FILL)
  const material = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (ratio(rast, c, r) >= TRACE && !inSub(c, r)) material.push([c, r]);
  }
  const convex = arcs.filter(a => !a.inverse);
  const matOk = (c, r) => ratio(rast, c, r) >= FILL || inSub(c, r);
  let extraRects; try { extraRects = coverCells(material, matOk, coordX, coordY, arcs, forbidden, convex); } catch (e) { throw new Error("MATERIAL " + e.message); }
  const parts = extraRects.map(px => ({ rect: px, corners: {} }));

  // repair: every convex arc must be owned by some add corner
  for (const a of convex) {
    if (parts.some(p => ownsArc(p.rect, a))) continue;
    // largest legal rect owning this arc corner (cells ok / sub interiors / own cuts)
    let best = null, bestArea = -1;
    for (const x0 of coordX) for (const x1 of coordX) {
      if (x1 <= x0) continue;
      for (const y0 of coordY) for (const y1 of coordY) {
        if (y1 <= y0) continue;
        if (!ownsArc([x0, x1, y0, y1], a)) continue;
        let legal = true;
        for (let r = y0 / Q; r < y1 / Q && legal; r++) for (let c = x0 / Q; c < x1 / Q; c++) {
          if (matOk(c, r)) continue;
          let cut = false;
          for (const cx of [x0, x1]) for (const cy of [y0, y1]) {
            for (const aa of arcsAt(arcs, cx, cy)) {
              if (pureCutCell(aa, cx, cy, x0, x1, y0, y1, c, c + 1, r, r + 1)) cut = true;
            }
          }
          if (!cut) { legal = false; break; }
        }
        if (!legal) continue;
        const area = (x1 - x0) * (y1 - y0);
        if (area > bestArea) { bestArea = area; best = [x0, x1, y0, y1]; }
      }
    }
    if (best) parts.push({ rect: best, corners: {} });
    else warnings.push(`convex arc (${a.corner.x},${a.corner.y}) r=${a.rx}: no owning rect found`);
  }

  // arcs round both the adds and the subs they touch
  warnings.push(...assignCorners(parts, arcs));

  return { adds: parts, subs: subItems, warnings, ratio: rast, arcs };
}

module.exports = { extractGlyph, pxToUnit, outline, emptyComponents, coverCells, assignCorners, growHost, pureCutCell, arcsAt };
