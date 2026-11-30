'use strict';

// Point-mirror consistency for lib/render.js.
//
// For each char x grid:
//   (a) task property: flip(render(spec, mirroredGrid)) vs render(spec, grid)
//   (b) renderer covariance: flip(render(spec, mirroredGrid)) vs render(mirrorSpec(spec), grid)
// mirrorSpec mirrors rect coords in unit space (u -> 5-u swaps x0/x1) and swaps corner tokens.
// (b) isolates the renderer: it must hold for every char. (a) additionally requires the glyph
// definition itself to be mirror-symmetric in unit space.
//
// Pass threshold: pixels with alpha diff > 1/255 under 0.05%.

const { chromium } = require('playwright');
const { renderSvg } = require('../lib/render');
const spec = require('../extract/spec.json');

const GRIDS = {
  uniform: spec.grids['uniform-grid'],
  'right-top': spec.grids['right-top-grid'],
  'left-bottom': spec.grids['left-bottom-grid'],
  random: { x: [0, 37, 158, 261, 402, 600], y: [0, 113, 287, 505, 731, 900] },
};

const TOL_RATE = 0.0005;

function mirrorGrid(g, axes) {
  const out = {};
  if (axes.includes('x')) out.x = [...g.x].reverse().map(v => 600 - v);
  else out.x = g.x;
  if (axes.includes('y')) out.y = [...g.y].reverse().map(v => 900 - v);
  else out.y = g.y;
  return out;
}

const SWAP_X = { tl: 'tr', tr: 'tl', br: 'bl', bl: 'br' };
const SWAP_Y = { tl: 'bl', bl: 'tl', tr: 'br', br: 'tr' };

function mirrorShape(s, axes) {
  const swap = {};
  for (const [tok, dir] of Object.entries(s.corners || {})) {
    let t = tok;
    if (axes.includes('x')) t = SWAP_X[t];
    if (axes.includes('y')) t = SWAP_Y[t];
    swap[dir] = t;
  }
  const r = s.rect;
  const rect = {};
  if (axes.includes('x')) { rect.x0 = 5 - r.x1; rect.x1 = 5 - r.x0; } else { rect.x0 = r.x0; rect.x1 = r.x1; }
  if (axes.includes('y')) { rect.y0 = 5 - r.y1; rect.y1 = 5 - r.y0; } else { rect.y0 = r.y0; rect.y1 = r.y1; }
  return { rect, corners: swap };
}

function mirrorSpec(cs, axes) {
  return {
    adds: cs.adds.map(s => mirrorShape(s, axes)),
    subs: (cs.subs || []).map(s => mirrorShape(s, axes)),
  };
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');

  // Rasterize three SVGs, compare flipped second against first and third.
  async function compare(svgOrig, svgMir, svgMirSpec, axes) {
    return page.evaluate(async ({ svgOrig, svgMir, svgMirSpec, axes }) => {
      function alphaOf(svg) {
        return new Promise((resolve, reject) => {
          const img = new Image();
          const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = 600; c.height = 900;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, 600, 900);
            URL.revokeObjectURL(url);
            resolve(ctx.getImageData(0, 0, 600, 900).data);
          };
          img.onerror = () => reject(new Error('svg load failed'));
          img.src = url;
        });
      }
      const a = await alphaOf(svgOrig);
      const b = await alphaOf(svgMir);
      const c = await alphaOf(svgMirSpec);
      const W = 600, H = 900, fx = axes.includes('x'), fy = axes.includes('y');
      function diffStats(target) {
        let mismatches = 0, maxDiff = 0, worst = null;
        for (let y = 0; y < H; y++) {
          const sy = fy ? H - 1 - y : y;
          for (let x = 0; x < W; x++) {
            const sx = fx ? W - 1 - x : x;
            const d = Math.abs(a[(y * W + x) * 4 + 3] - target[(sy * W + sx) * 4 + 3]);
            if (d > maxDiff) { maxDiff = d; worst = { x, y, d }; }
            if (d > 1) mismatches++;
          }
        }
        return { mismatches, total: W * H, rate: mismatches / (W * H), maxDiff, worst };
      }
      return { vsOrig: diffStats(b), vsMirSpec: diffStats(c) };
    }, { svgOrig, svgMir, svgMirSpec, axes });
  }

  // Harness sanity: same SVG twice, no flip, must be exactly identical.
  const sanity = await page.evaluate(async () => {
    function alphaOf(svg) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = 600; c.height = 900;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, 600, 900);
          URL.revokeObjectURL(url);
          resolve(ctx.getImageData(0, 0, 600, 900).data);
        };
        img.onerror = () => reject(new Error('svg load failed'));
        img.src = url;
      });
    }
    const svg = `<svg width="600" height="900" viewBox="0 0 600 900" xmlns="http://www.w3.org/2000/svg"><path d="M30 0H570V900H30Z" fill="black"/></svg>`;
    const a = await alphaOf(svg);
    const b = await alphaOf(svg);
    let d = 0;
    for (let i = 3; i < a.length; i += 4) if (a[i] !== b[i]) d++;
    return d;
  });
  if (sanity !== 0) throw new Error(`harness sanity failed: ${sanity} differing pixels on identical input`);

  const charNames = Object.keys(spec.chars).sort();
  const rows = [];
  const failA = [];
  const failB = [];

  for (const [gname, g] of Object.entries(GRIDS)) {
    for (const ch of charNames) {
      const cs = spec.chars[ch];
      for (const axes of [['x'], ['x', 'y']]) {
        const mode = axes.join('');
        const gm = mirrorGrid(g, axes);
        const svgOrig = renderSvg(cs, g.x, g.y);
        const svgMir = renderSvg(cs, gm.x, gm.y);
        const mspec = mirrorSpec(cs, axes);
        const svgMirSpec = renderSvg(mspec, g.x, g.y);
        const r = await compare(svgOrig, svgMir, svgMirSpec, axes);
        rows.push({ grid: gname, char: ch, mode, ...r });
        if (r.vsOrig.rate >= TOL_RATE) failA.push({ grid: gname, char: ch, mode, rate: r.vsOrig.rate, maxDiff: r.vsOrig.maxDiff });
        if (r.vsMirSpec.rate >= TOL_RATE) failB.push({ grid: gname, char: ch, mode, rate: r.vsMirSpec.rate, maxDiff: r.vsMirSpec.maxDiff, worst: r.vsMirSpec.worst });
      }
    }
  }

  await browser.close();

  const summary = {};
  for (const r of rows) {
    const k = r.grid;
    summary[k] = summary[k] || { n: 0, failA: 0, failB: 0 };
    summary[k].n++;
    if (r.vsOrig.rate >= TOL_RATE) summary[k].failA++;
    if (r.vsMirSpec.rate >= TOL_RATE) summary[k].failB++;
  }
  console.log('per-grid summary (36 chars x 2 modes = 72 checks each):');
  for (const [k, v] of Object.entries(summary)) {
    console.log(`  ${k}: vsOrig failures (task property) ${v.failA}/${v.n}, vsMirSpec failures (renderer covariance) ${v.failB}/${v.n}`);
  }

  console.log(`\n(a) task property vsOrig: ${failA.length} failing checks over ${rows.length}`);
  const byCharA = {};
  for (const f of failA) (byCharA[f.char] = byCharA[f.char] || []).push(`${f.grid}/${f.mode} rate=${(f.rate * 100).toFixed(3)}%`);
  for (const [ch, lst] of Object.entries(byCharA)) console.log(`  ${ch}: ${lst.join(', ')}`);

  console.log(`\n(b) renderer covariance vsMirSpec: ${failB.length} failing checks`);
  for (const f of failB) console.log(`  ${f.char} ${f.grid}/${f.mode} rate=${(f.rate * 100).toFixed(5)}% maxDiff=${f.maxDiff} worst=(${f.worst.x},${f.worst.y},d=${f.worst.d})`);

  if (failA.length || failB.length) process.exitCode = 1;
}

main().catch(e => { console.error(e); process.exit(1); });
