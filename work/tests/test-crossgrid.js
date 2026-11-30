'use strict';

// Cross-grid fidelity: same char definitions rendered on uniform / right-top / left-bottom
// grids, IoU against each grid's original SVG, per-cell diff maps for A/B/C, and
// re-verification of all 36 uniform-grid IoUs against extract/iou.json.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { RADII, renderSvg, makeMapper, shapePath } = require('../lib/render');
const { rasterize } = require('../lib/raster');

const ROOT = '/home/zain_chen/kiyo-n-zane/obese-type/chars';
const WORK = '/home/zain_chen/kiyo-n-zane/obese-type/work';
const spec = JSON.parse(fs.readFileSync(path.join(WORK, 'extract/spec.json'), 'utf8'));
const recorded = JSON.parse(fs.readFileSync(path.join(WORK, 'extract/iou.json'), 'utf8'));

const NAMES = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z';
const fileOf = ch => (ch === 'A' ? 'Union.svg' : 'Union-' + NAMES.indexOf(ch) + '.svg');
const COLS = 40, ROWS = 60, FILL = 0.55;
const TOL_BELOW = 0.002;   // uniform recheck: flag if new IoU < recorded - this
const TOL_MATCH = 0.005;   // cross-grid: values should reproduce recorded ones

async function pixelMask(page, svgString) {
  return page.evaluate(async (svg) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    return new Promise((resolve, reject) => {
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 900;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 600, 900);
        ctx.drawImage(img, 0, 0, 600, 900);
        resolve(Array.from(ctx.getImageData(0, 0, 600, 900).data.filter((_, i) => i % 4 === 0)));
      };
      img.onerror = () => reject(new Error('svg load failed'));
      img.src = url;
    });
  }, svgString);
}

function pixelIou(a, b) {
  let inter = 0, union = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] < 128, y = b[i] < 128;
    if (x && y) inter++;
    if (x || y) union++;
  }
  return union ? inter / union : 1;
}

function quadrant(r, c) {
  return (r < ROWS / 2 ? 'top' : 'bottom') + '-' + (c < COLS / 2 ? 'left' : 'right');
}

// Per-cell diff map + cluster summary: where do O (missing) and + (extra) cells sit.
function diffSummary(A, B) {
  const marks = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = A[r * COLS + c] / 255 >= FILL, b = B[r * COLS + c] / 255 >= FILL;
      if (a !== b) marks.push({ r, c, kind: a ? 'O' : '+' });
    }
  }
  const summary = (kind) => {
    const cells = marks.filter(m => m.kind === kind);
    if (!cells.length) return { cells: 0 };
    const rs = cells.map(m => m.r), cs = cells.map(m => m.c);
    const r0 = Math.min(...rs), r1 = Math.max(...rs), c0 = Math.min(...cs), c1 = Math.max(...cs);
    const quads = {};
    for (const m of cells) {
      const q = quadrant(m.r, m.c);
      quads[q] = (quads[q] || 0) + 1;
    }
    const cr = Math.round(cells.reduce((s, m) => s + m.r, 0) / cells.length * 10) / 10;
    const cc = Math.round(cells.reduce((s, m) => s + m.c, 0) / cells.length * 10) / 10;
    return {
      cells: cells.length,
      bbox: { rows: [r0, r1], cols: [c0, c1], pxRows: [r0 * 15, (r1 + 1) * 15], pxCols: [c0 * 15, (c1 + 1) * 15] },
      centroid: { row: cr, col: cc, px: [cc * 15, cr * 15] },
      quadrants: quads,
      dominant: Object.entries(quads).sort((x, y) => y[1] - x[1])[0][0],
    };
  };
  return {
    map: Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => {
        const a = A[r * COLS + c] / 255 >= FILL, b = B[r * COLS + c] / 255 >= FILL;
        return a && b ? '.' : a ? 'O' : b ? '+' : ' ';
      }).join('')),
    missing: summary('O'),
    extra: summary('+'),
  };
}

// Arbitrary-grid support: analytic check of the unit->px mapping and shape geometry
// on a synthetic non-uniform grid, no browser involved.
function checkArbitraryGrid() {
  const ux = [0, 90, 200, 310, 450, 600];
  const uy = [0, 150, 300, 500, 640, 900];
  const X = makeMapper(ux), Y = makeMapper(uy);
  const cases = [];
  const expect = (u, m, v, what) => {
    if (Math.abs(m(u) - v) > 1e-9) throw new Error(`arbitrary grid ${what}: u=${u} -> ${m(u)}, expected ${v}`);
    cases.push({ what, u, px: v });
  };
  expect(0, X, 0, 'x'); expect(1, X, 90, 'x'); expect(1.5, X, 145, 'x');
  expect(2.5, X, 255, 'x'); expect(4, X, 450, 'x'); expect(5, X, 600, 'x');
  expect(1, Y, 150, 'y'); expect(2.2, Y, 340, 'y'); expect(4.5, Y, 770, 'y'); expect(5, Y, 900, 'y');
  // shapePath on arbitrary grid must land exactly at mapped rect bounds
  const shape = { rect: { x0: 1.5, x1: 3.25, y0: 2.2, y1: 4.5 }, corners: { tl: 'L', br: 'S' } };
  const d = shapePath(shape, X, Y);
  const m0 = /^M([\d.-]+) ([\d.-]+)H/.exec(d);
  if (!m0) throw new Error('arbitrary grid: shapePath output unparsable');
  const expX = X(1.5) + Math.min(RADII.L, (X(3.25) - X(1.5)) / 2, (Y(4.5) - Y(2.2)) / 2);
  if (Math.abs(parseFloat(m0[1]) - expX) > 0.01) {
    throw new Error(`arbitrary grid: corner start x=${m0[1]}, expected ${expX} (L clamp at mapped bounds)`);
  }
  cases.push({ what: 'shapePath start x after clamp', px: parseFloat(m0[1]) });
  return cases;
}

(async () => {
  const failures = [];
  const fail = (name, detail) => { failures.push({ name, detail }); console.error('FAIL: ' + name + ' — ' + detail); };

  // Part 1: analytic arbitrary-grid check (fail fast before any rendering)
  let arbitrary;
  try { arbitrary = checkArbitraryGrid(); }
  catch (e) { fail('arbitrary-grid-mapping', e.message); }

  // Part 2: pixel IoU, all comparisons
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');

  const uniformChars = Object.keys(spec.chars);
  const uniformResults = [];
  for (const ch of uniformChars) {
    const grid = spec.grids['uniform-grid'];
    const A = await pixelMask(page, fs.readFileSync(path.join(ROOT, 'uniform-grid', fileOf(ch)), 'utf8'));
    const B = await pixelMask(page, renderSvg(spec.chars[ch], grid.x, grid.y));
    uniformResults.push({ char: ch, iou: Math.round(pixelIou(A, B) * 10000) / 10000 });
  }

  const recMap = new Map(recorded.map(r => [r.grid + '/' + r.char, r.iou]));
  const uniformFlags = [];
  for (const { char, iou } of uniformResults) {
    const rec = recMap.get('uniform-grid/' + char);
    if (rec === undefined) { fail('uniform-recheck', 'no recorded IoU for ' + char); continue; }
    if (iou < rec - TOL_BELOW) uniformFlags.push({ char, recorded: rec, recomputed: iou, drop: Math.round((rec - iou) * 10000) / 10000 });
  }
  const uniformMean = uniformResults.reduce((s, r) => s + r.iou, 0) / uniformResults.length;

  const crossGrid = [];
  for (const gridName of ['uniform-grid', 'right-top-grid', 'left-bottom-grid']) {
    const grid = spec.grids[gridName];
    for (const ch of ['A', 'B', 'C']) {
      const A = await pixelMask(page, fs.readFileSync(path.join(ROOT, gridName, fileOf(ch)), 'utf8'));
      const B = await pixelMask(page, renderSvg(spec.chars[ch], grid.x, grid.y));
      const iou = Math.round(pixelIou(A, B) * 10000) / 10000;
      const rec = recMap.get(gridName + '/' + ch);
      crossGrid.push({ grid: gridName, char: ch, iou, recorded: rec, matchesRecorded: rec !== undefined && Math.abs(iou - rec) <= TOL_MATCH });
    }
  }
  await browser.close();

  // Part 3: 40x60 diff maps for A/B/C on the two ABC grids + uniform baseline
  const diffMaps = {};
  for (const gridName of ['uniform-grid', 'right-top-grid', 'left-bottom-grid']) {
    const grid = spec.grids[gridName];
    for (const ch of ['A', 'B', 'C']) {
      const A = await rasterize(fs.readFileSync(path.join(ROOT, gridName, fileOf(ch)), 'utf8'));
      const B = await rasterize(renderSvg(spec.chars[ch], grid.x, grid.y));
      diffMaps[gridName + '/' + ch] = diffSummary(A, B);
    }
  }

  const crossFlags = crossGrid.filter(r => !r.matchesRecorded);
  if (crossFlags.length) for (const r of crossFlags) fail('cross-grid-iou', `${r.grid}/${r.char}: got ${r.iou}, recorded ${r.recorded}`);
  if (uniformFlags.length) for (const f of uniformFlags) fail('uniform-recheck', `${f.char}: recomputed ${f.recomputed} vs recorded ${f.recorded} (drop ${f.drop})`);

  const result = {
    pass: failures.length === 0,
    arbitraryGrid: { breakpoints: { x: [0, 90, 200, 310, 450, 600], y: [0, 150, 300, 500, 640, 900] }, checks: arbitrary },
    uniformRecheck: {
      mean: Math.round(uniformMean * 10000) / 10000,
      chars: uniformResults,
      flagged: uniformFlags,
      tolerance: TOL_BELOW,
    },
    crossGrid,
    diffMaps,
  };
  console.log(JSON.stringify(result, null, 1));
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
