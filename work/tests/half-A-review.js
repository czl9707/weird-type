const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const current = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 3.5 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 0, x1: 2, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 3, x1: 5, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
  ],
  subs: [
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: { tl: 'S', tr: 'S' } },
  ],
};

const naive = JSON.parse(JSON.stringify(current));
naive.adds[0].rect.y1 = 3;

const proposed = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 3 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 2, x1: 3, y0: 2, y1: 4 }, corners: {} },
    { rect: { x0: 0, x1: 2, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 3, x1: 5, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
  ],
  subs: JSON.parse(JSON.stringify(current.subs)),
};

(async () => {
  for (const [name, spec] of [['current', current], ['naive', naive], ['proposed', proposed]]) {
    const v = await rb.verify('A', spec);
    const iou = await lib.pixelIou('A', 'uniform', spec);
    console.log(name, JSON.stringify({
      iou: v.iou, ok: v.ok, strictMissing: v.strictMissing, strictExtra: v.strictExtra,
      lingering: v.lingering, badEdges: v.badEdges, pixelIou: iou,
    }));
  }
})();
