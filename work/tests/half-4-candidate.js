'use strict';
// Candidate: all .5 edges of '4' converted to integers per the design rule.
// None of the glyph's visible outline coordinates sit on a half-cell (original
// boundary lines are integers, quarters 1.25/1.75/4.75, or arc tangent rows), so
// every .5 is construction-only and must become an integer. Backdrop blocks sit
// exactly under their cut (sub) so their sharp integer edges never leak past a
// neighbouring block's rounded corner.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const candidate = {
  adds: [
    { rect: { x0: 0, x1: 1, y0: 0, y1: 4 }, corners: { bl: 'S', tl: 'S', tr: 'S' } },
    { rect: { x0: 2, x1: 4, y0: 0, y1: 4 }, corners: { tl: 'S', tr: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 3, y1: 4 }, corners: { bl: 'S', br: 'S', tr: 'S' } },
    { rect: { x0: 2, x1: 4, y0: 4, y1: 5 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 1, x1: 2, y0: 2, y1: 5 }, corners: {} },
    { rect: { x0: 4, x1: 5, y0: 2, y1: 3 }, corners: {} },
    { rect: { x0: 4, x1: 5, y0: 4, y1: 5 }, corners: {} },
  ],
  subs: [
    { rect: { x0: 1, x1: 2, y0: 2, y1: 3 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 2, y1: 3 }, corners: { bl: 'S' } },
    { rect: { x0: 1, x1: 2, y0: 4, y1: 5 }, corners: { tr: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 4, y1: 5 }, corners: { tl: 'S' } },
  ],
};

(async () => {
  const v = await rb.verify('4', candidate);
  console.log('CAND verify', JSON.stringify({ iou: v.iou, sm: v.strictMissing.length, se: v.strictExtra.length, ling: v.lingering, be: v.badEdges.length, joints: v.joints, ok: v.ok }));
  if (v.strictMissing.length) console.log('missing', JSON.stringify(v.strictMissing));
  if (v.strictExtra.length) console.log('extra', JSON.stringify(v.strictExtra));
  const piou = await lib.pixelIou('4', 'uniform', candidate);
  console.log('CAND pixelIou', piou, 'delta vs base 0.9998869089907353:', piou - 0.9998869089907353);
  const cmp = await lib.compare('4', 'uniform', candidate);
  console.log('missing arcs:', JSON.stringify(cmp.missing), 'extra:', JSON.stringify(cmp.extra));
  console.log(cmp.diff);
})().catch(e => { console.error(e); process.exit(1); });
