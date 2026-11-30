'use strict';
// Evidence that add1.y1=1.5 and add2.y0=3.5 are forced: integer alternatives
// break outer-corner arcs (L clamp) or square the mouth bump arcs.
const rb = require('../lib/rebuild');

const cand = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1.5 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 0, x1: 5, y0: 3.5, y1: 5 }, corners: { bl: 'L', br: 'L' } },
    { rect: { x0: 0, x1: 2, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 4, x1: 5, y0: 1, y1: 2 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 3, y1: 4 }, corners: { tl: 'S', tr: 'S' } },
  ],
  subs: [{ rect: { x0: 2, x1: 4, y0: 1, y1: 4 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } }],
};

const variants = {
  'add1.y1=1': s => { s.adds[0].rect.y1 = 1; },
  'add1.y1=2': s => { s.adds[0].rect.y1 = 2; s.adds[0].corners.br = 'S'; },
  'add2.y0=3': s => { s.adds[1].rect.y0 = 3; s.adds[1].corners.tr = 'S'; },
  'add2.y0=4': s => { s.adds[1].rect.y0 = 4; },
};

(async () => {
  for (const [name, mut] of Object.entries(variants)) {
    const spec = JSON.parse(JSON.stringify(cand));
    mut(spec);
    const v = await rb.verify('C', spec);
    console.log(name, JSON.stringify({
      iou: v.iou, ok: v.ok,
      strictMissing: v.strictMissing, strictExtra: v.strictExtra,
      lingering: v.lingering, badEdges: v.badEdges,
    }));
  }
})();
