'use strict';

// Per-char spec-fix harness. Agents use this to iterate a single char's spec entry:
// render vs original, cell IoU, pixel IoU, diff map, and corner-arc matching.

const fs = require('fs');
const { chromium } = require('playwright');
const { rasterize } = require('./raster');
const { renderSvg } = require('./render');
const { outline } = require('./extract');

const WORK = __dirname + '/..';
const ROOT = WORK + '/../chars';
const NAMES = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'; // export order: file i holds NAMES[i]
const GRID_DIRS = { uniform: 'uniform-grid', 'right-top': 'right-top-grid', 'left-bottom': 'left-bottom-grid' };

function loadSpec() { return JSON.parse(fs.readFileSync(WORK + '/extract/spec.json', 'utf8')); }
function fileOf(ch) { return ch === 'A' ? 'Union.svg' : 'Union-' + NAMES.indexOf(ch) + '.svg'; }
function gridOf(name) { return loadSpec().grids[GRID_DIRS[name]]; }
function originalSvg(ch, gridName) { return fs.readFileSync(`${ROOT}/${GRID_DIRS[gridName]}/${fileOf(ch)}`, 'utf8'); }

async function cellMask(charSpec, gridName) {
  const g = gridOf(gridName);
  return rasterize(renderSvg(charSpec, g.x, g.y));
}
function cellIou(a, b) {
  let inter = 0, union = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] / 255 >= 0.55, y = b[i] / 255 >= 0.55;
    if (x && y) inter++;
    if (x || y) union++;
  }
  return union ? inter / union : 1;
}
function diffMap(a, b) {
  const lines = [];
  for (let r = 0; r < 60; r++) {
    let line = '';
    for (let c = 0; c < 40; c++) {
      const i = r * 40 + c;
      const x = a[i] / 255 >= 0.55, y = b[i] / 255 >= 0.55;
      line += x && y ? '.' : x ? 'O' : y ? '+' : ' ';
    }
    lines.push(String(r).padStart(2) + ' ' + line);
  }
  return lines.join('\n');
}

async function compare(ch, gridName, charSpec) {
  const spec = charSpec || loadSpec().chars[ch];
  const A = await rasterize(originalSvg(ch, gridName));
  const B = await cellMask(spec, gridName);
  const iou = cellIou(A, B);
  const origArcs = outline(originalSvg(ch, gridName)).arcs.map(a => ({ x: a.corner.x, y: a.corner.y, r: a.rx }));
  const rSvg = renderSvg(spec, gridOf(gridName).x, gridOf(gridName).y, 'cmp');
  // gather arcs from every path element (mask subs + adds), deduped by corner
  const rendArcs = [];
  for (const m of rSvg.matchAll(/ d="([^"]+)"/g)) {
    for (const a of outline(`<svg><path d="${m[1]}"/></svg>`).arcs) {
      if (!rendArcs.some(b => Math.abs(b.x - a.corner.x) <= 15 && Math.abs(b.y - a.corner.y) <= 15)) {
        rendArcs.push({ x: a.corner.x, y: a.corner.y, r: a.rx });
      }
    }
  }
  const matchedOrig = [], missing = [];
  for (const a of origArcs) {
    const m = rendArcs.find(b => Math.abs(b.x - a.x) <= 15 && Math.abs(b.y - a.y) <= 15 && Math.abs(b.r - a.r) <= 4);
    if (m) matchedOrig.push(a); else missing.push(a);
  }
  const extra = rendArcs.filter(b => !origArcs.some(a => Math.abs(b.x - a.x) <= 15 && Math.abs(b.y - a.y) <= 15 && Math.abs(b.r - a.r) <= 4));
  return { ch, gridName, iou, missing, extra, diff: diffMap(A, B) };
}

// pixel IoU at 600x900 (ground truth metric)
let browser = null, page = null;
async function ensurePage() {
  if (!browser) {
    const { chromium } = require('playwright');
    browser = await chromium.launch({ channel: 'chrome' });
    page = await (await browser.newContext()).newPage();
    await page.setContent('<!doctype html><body></body>');
  }
}
async function maskOf(svg) {
  await ensurePage();
  return page.evaluate(async (s) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
    return new Promise((res, rej) => {
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 900;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 600, 900);
        ctx.drawImage(img, 0, 0, 600, 900);
        res(Array.from(ctx.getImageData(0, 0, 600, 900).data.filter((_, i) => i % 4 === 0)));
      };
      img.onerror = rej;
      img.src = url;
    });
  }, svg);
}
async function pixelIou(ch, gridName, charSpec) {
  const spec = charSpec || loadSpec().chars[ch];
  const g = gridOf(gridName);
  const A = await maskOf(originalSvg(ch, gridName));
  const B = await maskOf(renderSvg(spec, g.x, g.y, 'px-' + (++pixelIou.n)));
  let inter = 0, union = 0;
  for (let i = 0; i < A.length; i++) {
    const a = A[i] < 128, b = B[i] < 128;
    if (a && b) inter++;
    if (a || b) union++;
  }
  return union ? inter / union : 1;
}
pixelIou.n = 0;

// Structural report for gap/lingering-piece detection: black components and thin
// enclosed white slivers (< 45px across — counters are >= ~100px), render vs original.
async function structure(ch, gridName, charSpec) {
  const analyze = (px) => {
    const W = 600, H = 900;
    const black = i => px[i] < 128;
    const compsOf = (pred) => {
      const seen = new Uint8Array(W * H);
      const out = [];
      for (let i = 0; i < W * H; i++) {
        if (!pred(i) || seen[i]) continue;
        const stack = [i];
        seen[i] = 1;
        let touch = false, minx = W, maxx = -1, miny = H, maxy = -1, n = 0;
        while (stack.length) {
          const c = stack.pop();
          n++;
          const cx = c % W, cy = (c / W) | 0;
          if (cx < minx) minx = cx; if (cx > maxx) maxx = cx;
          if (cy < miny) miny = cy; if (cy > maxy) maxy = cy;
          if (cx === 0 || cx === W - 1 || cy === 0 || cy === H - 1) touch = true;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
            const k = ny * W + nx;
            if (pred(k) && !seen[k]) { seen[k] = 1; stack.push(k); }
          }
        }
        out.push({ bbox: [minx, miny, maxx + 1, maxy + 1], w: maxx - minx + 1, h: maxy - miny + 1, area: n, touchBorder: touch });
      }
      return out;
    };
    const comps = compsOf(black);
    const white = compsOf(i => !black(i));
    const thin = white.filter(c => !c.touchBorder && Math.min(c.w, c.h) < 45);
    // cracks: pixels a morphological closing (r=5) fills — hairline gaps between blocks
    const K = 5;
    const dil1 = new Uint8Array(W * H), dil2 = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 0;
      for (let d = -K; d <= K && !v; d++) { const xx = x + d; if (xx >= 0 && xx < W && black[y * W + xx]) v = 1; }
      dil1[y * W + x] = v;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 0;
      for (let d = -K; d <= K && !v; d++) { const yy = y + d; if (yy >= 0 && yy < H && dil1[yy * W + x]) v = 1; }
      dil2[y * W + x] = v;
    }
    const ero1 = new Uint8Array(W * H), ero2 = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 1;
      for (let d = -K; d <= K && v; d++) { const xx = x + d; if (xx < 0 || xx >= W || !dil2[y * W + xx]) v = 0; }
      ero1[y * W + x] = v;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 1;
      for (let d = -K; d <= K && v; d++) { const yy = y + d; if (yy < 0 || yy >= H || !ero1[yy * W + x]) v = 0; }
      ero2[y * W + x] = v;
    }
    let cracks = 0;
    for (let i = 0; i < W * H; i++) if (ero2[i] && !black[i]) cracks++;
    return { comps, thin, cracks };
  };
  const g = gridOf(gridName);
  const orig = analyze(await maskOf(originalSvg(ch, gridName)));
  const rend = analyze(await maskOf(renderSvg(charSpec || loadSpec().chars[ch], g.x, g.y, 'st-' + (++structure.n))));
  return { orig, rend };
}
structure.n = 0;

// Facing-edge joints between shapes of one list (adds or subs). gap 0 = exact shared
// edge (seam risk when the browser rasterizes at non-native scales); gap in (0, 0.02]
// units = near-miss. Both are sealed by overlap in seal().
function joints(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i].rect, b = list[j].rect;
      for (const axis of ['x', 'y']) {
        const [lo, hi] = axis === 'x' ? ['x0', 'x1'] : ['y0', 'y1'];
        const other = axis === 'x' ? ['y0', 'y1'] : ['x0', 'x1'];
        const ov = Math.min(a[other[1]], b[other[1]]) - Math.max(a[other[0]], b[other[0]]);
        if (ov <= 0.05) continue;
        const gap = b[lo] - a[hi];
        const gapAlt = a[lo] - b[hi];
        if (gap >= 0 && gap <= 0.02) out.push({ i, j, axis, gap });
        else if (gapAlt >= 0 && gapAlt <= 0.02) out.push({ i, j, axis, gap: gapAlt });
      }
    }
  }
  return out;
}

// Extend shapes at exact/near joints so blocks overlap by 0.01 units instead of
// touching — kills antialiasing seams at any render scale.
function seal(charSpec) {
  const out = { adds: charSpec.adds.map(s => ({ ...s, rect: { ...s.rect } })), subs: (charSpec.subs || []).map(s => ({ ...s, rect: { ...s.rect } })) };
  for (const list of [out.adds, out.subs]) {
    for (const jt of joints(list)) {
      const a = list[jt.i].rect, b = list[jt.j].rect;
      const [lo, hi] = jt.axis === 'x' ? ['x0', 'x1'] : ['y0', 'y1'];
      if (b[lo] - a[hi] >= 0 && b[lo] - a[hi] <= 0.02) a[hi] = (b[lo] + a[hi]) / 2 + 0.005;
      else if (a[lo] - b[hi] >= 0 && a[lo] - b[hi] <= 0.02) b[hi] = (a[lo] + b[hi]) / 2 + 0.005;
    }
  }
  return out;
}

module.exports = { loadSpec, fileOf, gridOf, originalSvg, cellMask, cellIou, diffMap, compare, pixelIou, structure, maskOf, joints, seal };
