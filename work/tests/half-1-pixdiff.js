'use strict';
// Pixel-level diff of baseline render vs candidate render for char '1'.
const fs = require('fs');
const lib = require('../lib/charlib');
const { renderSvg } = require('../lib/render');
const base = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8')).chars['1'];
const cand = {
  adds: [
    { rect: { x0: 1, x1: 3, y0: 0, y1: 2 }, corners: { tl: 'L' } },
    { rect: { x0: 2, x1: 4, y0: 0, y1: 4 }, corners: { tr: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 3, y1: 4 }, corners: {} },
    { rect: { x0: 1, x1: 2, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 0, x1: 5, y0: 4, y1: 5 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
  ],
  subs: [
    { rect: { x0: 1, x1: 2, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S' } },
    { rect: { x0: 1, x1: 2, y0: 1, y1: 4 }, corners: { tr: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 0, y1: 4 }, corners: { bl: 'S' } },
  ],
};
(async () => {
  const g = lib.gridOf('uniform');
  const A = await lib.maskOf(renderSvg(base, g.x, g.y, 'pd-a'));
  const B = await lib.maskOf(renderSvg(cand, g.x, g.y, 'pd-b'));
  let candOnly = 0, baseOnly = 0;
  const spots = {};
  for (let i = 0; i < A.length; i++) {
    const a = A[i] < 128, b = B[i] < 128;
    if (a && !b) { baseOnly++; const x = i % 600, y = (i - (i % 600)) / 600; const k = `${Math.floor(x / 30)}_${Math.floor(y / 30)}`; spots[k] = (spots[k] || 0) + 1; }
    if (b && !a) { candOnly++; const x = i % 600, y = (i - (i % 600)) / 600; const k = `${Math.floor(x / 30)}_${Math.floor(y / 30)}`; spots[k] = (spots[k] || 0) + 1; }
  }
  console.log('baseOnly(cand missing)', baseOnly, 'candOnly(cand extra)', candOnly);
  console.log(Object.entries(spots).sort((p, q) => q[1] - p[1]).map(([k, n]) => `x${k.split('_')[0] * 30}-${+k.split('_')[0] * 30 + 30} y${k.split('_')[1] * 30}-${+k.split('_')[1] * 30 + 30}: ${n}px`).join('\n'));
})().catch(e => { console.error(e); process.exit(1); });
