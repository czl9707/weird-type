'use strict';
// Where does the C variant differ? And exact original S line positions/arcs.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const { renderSvg } = require('../lib/render');

const spec = lib.loadSpec();
const clone = c => JSON.parse(JSON.stringify(c));

(async () => {
  const cvar = clone(spec.chars.C);
  cvar.adds[0].rect.y1 = 2;
  cvar.adds[1].rect.y0 = 3;
  const g = lib.gridOf('uniform');
  const A = await lib.maskOf(renderSvg(spec.chars.C, g.x, g.y, 'd1'));
  const B = await lib.maskOf(renderSvg(cvar, g.x, g.y, 'd2'));
  const O = await lib.maskOf(lib.originalSvg('C', 'uniform'));
  const W = 600, H = 900, px = (m, x, y) => m[y * W + x] < 128;
  // bounding boxes of differences
  let n = 0, minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (px(A, x, y) !== px(B, x, y)) { n++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
  console.log('C diff pixels=' + n, 'bbox', [minx, miny, maxx, maxy]);
  // sample: does original agree with current (A) or variant (B)?
  let aAgree = 0, bAgree = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (px(A, x, y) !== px(B, x, y)) { if (px(O, x, y) === px(A, x, y)) aAgree++; else bAgree++; }
  }
  console.log('C diff: original agrees with current=' + aAgree, 'variant=' + bAgree);

  const f = await rb.facts('S');
  console.log('S arcs:', JSON.stringify(f.arcs.map(a => ({ c: [a.corner.x, a.corner.y], r: a.rx, cv: a.convex }))));
  console.log('S hy:', [...f.hy.entries()].map(([k, v]) => k + ':' + Math.round(v[0]) + '-' + Math.round(v[1])).join(' '));
  console.log('S vx:', [...f.vx.entries()].map(([k, v]) => k + ':' + Math.round(v[0]) + '-' + Math.round(v[1])).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
