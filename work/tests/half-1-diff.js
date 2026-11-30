'use strict';
// Locate pixel loss of the integer-only candidate vs the baseline spec.
const fs = require('fs');
const lib = require('../lib/charlib');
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
  const a = await lib.pixelIou('1', 'uniform', base);
  const b = await lib.pixelIou('1', 'uniform', cand);
  console.log('baseline', a, 'candidate', b);
  const r = await lib.compare('1', 'uniform', cand);
  console.log('cellIou', r.iou);
  console.log(r.diff);
})().catch(e => { console.error(e); process.exit(1); });
