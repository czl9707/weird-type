'use strict';
// Half-cell audit for char '1'. Baseline vs integer-only restructure.
const fs = require('fs');
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const specPath = __dirname + '/../extract/spec.json';
const base = JSON.parse(fs.readFileSync(specPath, 'utf8'));

const candidate = {
  adds: [
    { rect: { x0: 1, x1: 3, y0: 0, y1: 2 }, corners: { tl: 'L' } },
    { rect: { x0: 2, x1: 4, y0: 0, y1: 4 }, corners: { tr: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 3, y1: 4 }, corners: {} },
    { rect: { x0: 1, x1: 2, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 0, x1: 5, y0: 4, y1: 5 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
  ],
  subs: [
    // tl S declares the (120,180) corner for strict matching; the convex arc
    // itself is unrenderable with integer edges (the r100 tl clamp needs
    // h>=200px, so every add covers the corner notch sharply). The cut below
    // removes this block's tl fillet, and its tr fillet duplicates the one
    // the cut itself keeps, so the union is unchanged by this block.
    { rect: { x0: 1, x1: 2, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S' } },
    { rect: { x0: 1, x1: 2, y0: 1, y1: 4 }, corners: { tr: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 0, y1: 4 }, corners: { bl: 'S' } },
  ],
};

(async () => {
  const out = {};
  out.baselineVerify = await rb.verify('1', base.chars['1']);
  out.baselineIou = await lib.pixelIou('1', 'uniform', base.chars['1']);
  out.candVerify = await rb.verify('1', candidate);
  out.candIou = await lib.pixelIou('1', 'uniform', candidate);
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
