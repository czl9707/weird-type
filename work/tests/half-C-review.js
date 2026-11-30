'use strict';
// Half-cell review for char C: test which .5 edges can become integers
// without changing the rendered union (verify ok + pixelIou).

const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const base = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1.5 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 0, x1: 5, y0: 3.5, y1: 5 }, corners: { bl: 'L', br: 'L' } },
    { rect: { x0: 0, x1: 2.5, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 4, x1: 5, y0: 0.5, y1: 2 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 3, y1: 4.5 }, corners: { tl: 'S', tr: 'S' } },
  ],
  subs: [{ rect: { x0: 2, x1: 4, y0: 1, y1: 4 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } }],
};

// add3.x1 2.5->2 (strip x240..300 swallowed by sub), add4.y0 0.5->1,
// add5.y1 4.5->4; add1.y1 / add2.y0 kept (forced, see notes)
const cand = {
  adds: [
    base.adds[0],
    base.adds[1],
    { rect: { x0: 0, x1: 2, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 4, x1: 5, y0: 1, y1: 2 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 3, y1: 4 }, corners: { tl: 'S', tr: 'S' } },
  ],
  subs: base.subs,
};

(async () => {
  for (const [name, spec] of [['base', base], ['cand', cand]]) {
    const v = await rb.verify('C', spec);
    console.log(name, JSON.stringify({
      iou: v.iou, ok: v.ok, strictMissing: v.strictMissing, strictExtra: v.strictExtra,
      lingering: v.lingering, badEdges: v.badEdges,
    }));
    const piou = await lib.pixelIou('C', 'uniform', spec);
    console.log(name, 'pixelIou', JSON.stringify(piou));
  }
})();
