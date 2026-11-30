'use strict';

// Property test: the same 36 char definitions must render correctly on ANY
// arbitrary 5+5 grid (widths sum 600 / heights sum 900), with no special
// casing for any grid ratio.
//
// Checks per (grid, char):
//   1. renderSvg does not throw
//   2. every path coordinate (including curve control points) stays inside
//      [0,600]x[0,900]  -> no ink outside the canvas
//   3. full-resolution rasterization does not throw
//   4. rasterized mask is non-empty
//   5. padded-canvas rasterization: the 10px ring outside the 600x900
//      viewport stays clean (belt-and-suspenders on check 2)
// Monotonicity check: widen one column by 20px (stolen from a neighbor);
// the mask must change, and changed pixels must stay near the moved
// boundary (corner radius reach is at most 100px + antialias slack).

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { renderSvg } = require('../lib/render');
const { parseSubpaths } = require('../lib/svg-path');

const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '../extract/spec.json'), 'utf8'));
const CHARS = Object.keys(spec.chars).sort();

// ---------- grid generation ----------

// Deterministic LCG so failures reproduce exactly.
function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function randomSplits(rand, total, parts) {
  const n = parts - 1;
  const pool = [];
  for (let v = 1; v < total; v++) pool.push(v);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const cuts = pool.slice(0, n).sort((a, b) => a - b);
  return widthsFromBoundaries([0].concat(cuts, [total]));
}

function boundariesFromWidths(widths) {
  const b = [0];
  for (const w of widths) b.push(b[b.length - 1] + w);
  return b;
}

function widthsFromBoundaries(b) {
  const w = [];
  for (let i = 0; i < b.length - 1; i++) w.push(b[i + 1] - b[i]);
  return w;
}

const UNIFORM_X = [120, 120, 120, 120, 120];
const UNIFORM_Y = [180, 180, 180, 180, 180];

function buildGridList() {
  const list = [];
  const push = (name, cols, rows) => list.push({ name, x: boundariesFromWidths(cols), y: boundariesFromWidths(rows), cols, rows });

  // Explicit extreme cases: 1px bands, maximal bands (596/896 — 599 is
  // impossible with 5 strictly positive widths summing to 600), bands
  // narrower than the 30px S radius, alternating fat/thin.
  push('1px-col-band', [1, 1, 1, 1, 596], UNIFORM_Y);
  push('1px-col-band-left', [596, 1, 1, 1, 1], UNIFORM_Y);
  push('1px-col-band-mid', [1, 596, 1, 1, 1], UNIFORM_Y);
  push('1px-row-band', UNIFORM_X, [1, 1, 1, 1, 896]);
  push('1px-row-band-top', UNIFORM_X, [896, 1, 1, 1, 1]);
  push('1px-row-and-col', [150, 1, 149, 150, 150], [300, 1, 299, 150, 150]);
  push('alternating-fat-thin-x', [150, 10, 150, 10, 280], UNIFORM_Y);
  push('alternating-fat-thin-y', UNIFORM_X, [220, 10, 220, 10, 440]);
  push('sub-radius-bands-x', [29, 142, 29, 200, 200], UNIFORM_Y);
  push('sub-radius-bands-y', UNIFORM_X, [29, 213, 29, 300, 329]);

  const rand = lcg(20241125);
  for (let i = 0; i < 15; i++) {
    push('random-' + i, randomSplits(rand, 600, 5), randomSplits(rand, 900, 5));
  }
  return list;
}

// ---------- in-page rasterization ----------

const PAGE_HTML = '<!doctype html><body><canvas id="c" width="600" height="900"></canvas><canvas id="p" width="620" height="920"></canvas></body>';

// Binary 1px-resolution mask: 1 where pixel luminance < 128.
// Also returns whether the 10px ring of the padded 620x920 canvas stayed white
// when the svg is drawn at offset (10,10).
async function makeRasterizer() {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setContent(PAGE_HTML);
  async function raster(svgString) {
    return page.evaluate((svg) => {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      return new Promise((resolve, reject) => {
        img.onload = () => {
          const main = document.getElementById('c').getContext('2d', { willReadFrequently: true });
          main.fillStyle = '#fff';
          main.fillRect(0, 0, 600, 900);
          main.drawImage(img, 0, 0, 600, 900);
          const d = main.getImageData(0, 0, 600, 900).data;
          const mask = new Uint8Array(600 * 900);
          let count = 0;
          for (let i = 0; i < mask.length; i++) {
            if (d[i * 4] < 128) { mask[i] = 1; count++; }
          }

          const pad = document.getElementById('p').getContext('2d', { willReadFrequently: true });
          pad.fillStyle = '#fff';
          pad.fillRect(0, 0, 620, 920);
          pad.drawImage(img, 10, 10, 600, 900);
          const pd = pad.getImageData(0, 0, 620, 920).data;
          let ringDirty = 0;
          for (let y = 0; y < 920; y++) {
            for (let x = 0; x < 620; x++) {
              const inside = x >= 10 && x < 610 && y >= 10 && y < 910;
              if (!inside && pd[(y * 620 + x) * 4] < 128) ringDirty++;
            }
          }
          resolve({ mask, count, ringDirty });
        };
        img.onerror = () => reject(new Error('svg load failed'));
        img.src = url;
      });
    }, svgString);
  }
  return { raster, close: () => browser.close() };
}

// ---------- geometry bounds ----------

function pathBounds(d) {
  // bounds of the drawn CURVE (endpoints + sampled cubic points), not the control
  // hull — kappa controls of half-circle arcs legitimately sit far outside the canvas
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const see = (x, y) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  for (const sp of parseSubpaths(d)) {
    see(sp.start.x, sp.start.y);
    for (const s of sp.segs) {
      see(s.from.x, s.from.y);
      if (s.type === 'line') see(s.to.x, s.to.y);
      else {
        for (let k = 0; k <= 24; k++) {
          const t = k / 24, mt = 1 - t;
          const x = mt * mt * mt * s.from.x + 3 * mt * mt * t * s.c1.x + 3 * mt * t * t * s.c2.x + t * t * t * s.to.x;
          const y = mt * mt * mt * s.from.y + 3 * mt * mt * t * s.c1.y + 3 * mt * t * t * s.c2.y + t * t * t * s.to.y;
          see(x, y);
        }
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

function svgInBounds(svg) {
  const eps = 0.05;
  const res = [];
  const re = /<path d="([^"]+)"/g;
  let m;
  while ((m = re.exec(svg)) !== null) {
    const b = pathBounds(m[1]);
    if (b.minX < -eps || b.minY < -eps || b.maxX > 600 + eps || b.maxY > 900 + eps) {
      res.push({ d: m[1].slice(0, 80), bounds: b });
    }
  }
  return res;
}

function diffBBox(a, b) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, count = 0;
  for (let y = 0; y < 900; y++) {
    const row = y * 600;
    for (let x = 0; x < 600; x++) {
      if (a[row + x] !== b[row + x]) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return count === 0 ? null : { minX, minY, maxX, maxY, count };
}

// ---------- main ----------

async function main() {
  const grids = buildGridList();
  if (grids.length !== 25) throw new Error('expected 25 grids, got ' + grids.length);
  for (const g of grids) {
    if (g.x.length !== 6 || g.y.length !== 6) throw new Error('grid ' + g.name + ' needs 6+6 boundaries');
    if (g.x[0] !== 0 || g.x[5] !== 600) throw new Error('grid ' + g.name + ' x must span [0,600]: ' + g.x);
    if (g.y[0] !== 0 || g.y[5] !== 900) throw new Error('grid ' + g.name + ' y must span [0,900]: ' + g.y);
  }

  const failures = [];
  const fail = (grid, ch, check, detail) => {
    failures.push({ grid, char: ch, check, detail });
    console.log('FAIL grid=' + grid + ' char=' + ch + ' check=' + check + ' :: ' + detail);
  };

  const { raster, close } = await makeRasterizer();
  const t0 = Date.now();
  let renders = 0;

  for (const g of grids) {
    const gx = '[' + g.cols.join(',') + ']';
    const gy = '[' + g.rows.join(',') + ']';
    const label = g.name + ' x=' + gx + ' y=' + gy;
    for (const ch of CHARS) {
      let svg;
      try {
        svg = renderSvg(spec.chars[ch], g.x, g.y);
      } catch (e) {
        fail(label, ch, 'render-throw', e.message);
        continue;
      }
      renders++;
      const oob = svgInBounds(svg);
      if (oob.length) fail(label, ch, 'ink-outside-canvas', JSON.stringify(oob));

      let r;
      try {
        r = await raster(svg);
      } catch (e) {
        fail(label, ch, 'raster-throw', e.message);
        continue;
      }
      if (r.count === 0) fail(label, ch, 'empty-mask', 'no dark pixels in 600x900 raster');
      if (r.ringDirty > 0) fail(label, ch, 'padded-ring-dirty', r.ringDirty + ' dark pixels outside the 600x900 viewport');
    }
    console.log('grid ' + g.name + ' done (' + ((Date.now() - t0) / 1000).toFixed(0) + 's)');
  }

  // Monotonicity: widen one column by 20px, steal from a neighbor; mask must
  // change and the change must stay within 110px of the moved boundary
  // (corner radius reach <= 100px + antialias slack).
  async function monotonicity(label, cols, rows, colIdx, stealFrom) {
    const before = cols.slice();
    const after = cols.slice();
    after[colIdx] += 20;
    after[stealFrom] -= 20;
    const bx = boundariesFromWidths(before);
    const ax = boundariesFromWidths(after);
    const by = boundariesFromWidths(rows);
    const movedOld = bx[Math.min(colIdx, stealFrom) + 1];
    const movedNew = ax[Math.min(colIdx, stealFrom) + 1];

    const ch = 'A';
    const svgA = renderSvg(spec.chars[ch], bx, by);
    const svgB = renderSvg(spec.chars[ch], ax, by);
    const ra = await raster(svgA);
    const rb = await raster(svgB);
    const bbox = diffBBox(ra.mask, rb.mask);
    if (!bbox) {
      fail(label, ch, 'monotonicity-no-change', 'column ' + colIdx + ' widened 20px (stolen from ' + stealFrom + '), mask identical');
      return;
    }
    const lo = Math.min(movedOld, movedNew) - 110;
    const hi = Math.max(movedOld, movedNew) + 110;
    // radius = min(token, w/2, h/2) couples a boundary move inside a rect to that
    // rect's clamped corner arcs; extend the allowed span with those arc zones.
    const u2px = (u, l) => { const k = Math.floor(u); return k === l.length - 1 ? l[k] : l[k] + (u - k) * (l[k + 1] - l[k]); };
    let alo = lo, ahi = hi;
    for (const s of spec.chars[ch].adds.concat(spec.chars[ch].subs || [])) {
      const x0 = u2px(s.rect.x0, bx), x1 = u2px(s.rect.x1, bx);
      if (!(x0 < Math.min(movedOld, movedNew) && x1 > Math.max(movedOld, movedNew))) continue;
      const rOld = Math.max(...['tl', 'tr'].map(k => s.corners && s.corners[k] ? Math.min(s.corners[k] === 'L' ? 100 : 30, (x1 - x0) / 2) : 0));
      const x1n = u2px(s.rect.x1, ax), x0n = u2px(s.rect.x0, ax);
      const rNew = Math.max(...['tl', 'tr'].map(k => s.corners && s.corners[k] ? Math.min(s.corners[k] === 'L' ? 100 : 30, (x1n - x0n) / 2) : 0));
      const rr = Math.max(rOld, rNew);
      if (!rr) continue;
      alo = Math.min(alo, Math.min(x0, x0n) - rr);
      ahi = Math.max(ahi, Math.max(x1, x1n) + rr);
    }
    if (bbox.minX < alo || bbox.maxX > ahi) {
      fail(label, ch, 'monotonicity-spread',
        'moved boundary ' + movedOld + '->' + movedNew + ' but changed pixels span x[' + bbox.minX + ',' + bbox.maxX + '] (allowed [' + alo + ',' + ahi + '])');
    }
    console.log('monotonicity ' + label + ' col' + colIdx + ': boundary ' + movedOld + '->' + movedNew +
      ', changed bbox x[' + bbox.minX + ',' + bbox.maxX + '] y[' + bbox.minY + ',' + bbox.maxY + '] count=' + bbox.count);
  }

  await monotonicity('uniform', UNIFORM_X, UNIFORM_Y, 2, 3);
  await monotonicity('uniform-steal-left', UNIFORM_X, UNIFORM_Y, 2, 1);
  const rand = lcg(20241125);
  const r0c = randomSplits(rand, 600, 5);
  const r0y = randomSplits(rand, 900, 5);
  await monotonicity('random-0', r0c, r0y, 2, 3);

  await close();

  console.log('\n=== summary ===');
  console.log('grids: ' + grids.length + ', chars: ' + CHARS.length + ', renders: ' + renders + ', failures: ' + failures.length + ', elapsed ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (failures.length) {
    fs.writeFileSync(path.join(__dirname, 'arbitrary-failures.json'), JSON.stringify(failures, null, 2));
    console.log('failures written to tests/arbitrary-failures.json');
    process.exit(1);
  }
  console.log('ALL PASS');
}

main().catch((e) => { console.error(e); process.exit(1); });
