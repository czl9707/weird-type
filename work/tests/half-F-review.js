'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const cand = {
  adds: [
    { rect: { x0: 0, x1: 2, y0: 0, y1: 5 }, corners: { tl: 'S', bl: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 4, y0: 2, y1: 3 }, corners: { tr: 'S', br: 'S' } },
  ],
  subs: [
    { rect: { x0: 2, x1: 5, y0: 1, y1: 2 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 5, y0: 3, y1: 5 }, corners: { tl: 'S' } },
  ],
};

(async () => {
  const base = await rb.verify('F', spec.chars.F);
  const c = await rb.verify('F', cand);
  const piB = await lib.pixelIou('F', 'uniform', spec.chars.F);
  const piC = await lib.pixelIou('F', 'uniform', cand);
  console.log('baseline verify:', { iou: base.iou, sm: base.strictMissing.length, se: base.strictExtra.length, ling: base.lingering, bad: base.badEdges.length, ok: base.ok });
  console.log('candidate verify:', { iou: c.iou, sm: c.strictMissing.length, se: c.strictExtra.length, ling: c.lingering, bad: c.badEdges.length, ok: c.ok });
  console.log('pixelIou baseline:', piB, 'candidate:', piC);
  const d = await lib.compare('F', 'uniform', cand).diff;
  console.log('diff baseline vs candidate (should be empty):', JSON.stringify(d));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
