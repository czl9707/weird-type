const fs = require('fs');
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const specAll = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
const baseline = specAll.chars.E;

// all-integer variant: stem right edge widened to 3.0 (still hidden under bars/cuts),
// subs widened to x 2..3 so their S corners keep the concave fillets at (2,1..4)
const candidate = {
  adds: [
    { rect: { x0: 0, x1: 3, y0: 0, y1: 5 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 4, y0: 2, y1: 3 }, corners: { tr: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 4, y1: 5 }, corners: { tr: 'S', br: 'S', bl: 'S' } },
  ],
  subs: [
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 4 }, corners: { tl: 'S', bl: 'S' } },
  ],
};

(async () => {
  const vb = await rb.verify('E', baseline);
  console.log('baseline:', JSON.stringify({ iou: vb.iou, sm: vb.strictMissing.length, se: vb.strictExtra.length, ling: vb.lingering, bad: vb.badEdges, ok: vb.ok }));
  const vc = await rb.verify('E', candidate);
  console.log('candidate:', JSON.stringify({ iou: vc.iou, sm: vc.strictMissing.length, se: vc.strictExtra.length, ling: vc.lingering, bad: vc.badEdges, ok: vc.ok }));
  const pb = await lib.pixelIou('E', 'uniform', baseline);
  const pc = await lib.pixelIou('E', 'uniform', candidate);
  console.log('pixelIou baseline', pb, 'candidate', pc);
  const diff = await lib.compare('E', 'uniform', candidate);
  console.log('diff vs original:', JSON.stringify(diff.diff));
})();
