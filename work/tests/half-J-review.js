'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const before = spec.chars.J;
const after = {
  adds: [
    before.adds[0],
    { rect: { x0: 1, x1: 3, y0: 0, y1: 5 }, corners: { br: 'L' } },
    before.adds[2],
    { rect: { x0: 3, x1: 5, y0: 1, y1: 4 }, corners: {} },
  ],
  subs: before.subs,
};

(async () => {
  const vb = await rb.verify('J', before);
  const va = await rb.verify('J', after);
  console.log('BEFORE', JSON.stringify({ iou: vb.iou, strictMissing: vb.strictMissing, strictExtra: vb.strictExtra, lingering: vb.lingering, badEdges: vb.badEdges, ok: vb.ok }));
  console.log('AFTER ', JSON.stringify({ iou: va.iou, strictMissing: va.strictMissing, strictExtra: va.strictExtra, lingering: va.lingering, badEdges: va.badEdges, ok: va.ok }));

  const pb = await lib.pixelIou('J', 'uniform', before);
  const pa = await lib.pixelIou('J', 'uniform', after);
  console.log('pixelIou before', pb, 'after', pa);

  const diff = await lib.compare('J', 'uniform', after);
  console.log('diff', JSON.stringify(diff.diff).slice(0, 400));
})().catch(e => { console.error(e); process.exit(1); });
