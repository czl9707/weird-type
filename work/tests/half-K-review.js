'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const K = JSON.parse(JSON.stringify(spec.chars.K));
const fixed = JSON.parse(JSON.stringify(K));
fixed.adds[3].rect.y0 = 2;
fixed.adds[3].rect.y1 = 5;

(async () => {
  const base = await rb.verify('K', K);
  const cand = await rb.verify('K', fixed);
  console.log('base ', JSON.stringify({ iou: base.iou, sm: base.strictMissing, se: base.strictExtra, ling: base.lingering, be: base.badEdges, joints: base.joints, ok: base.ok }));
  console.log('cand ', JSON.stringify({ iou: cand.iou, sm: cand.strictMissing, se: cand.strictExtra, ling: cand.lingering, be: cand.badEdges, joints: cand.joints, ok: cand.ok }));

  const pb = await lib.pixelIou('K', 'uniform', K);
  const pc = await lib.pixelIou('K', 'uniform', fixed);
  console.log('pixelIou base', pb, 'cand', pc);
  if (pc < pb - 1e-9) {
    const d = await lib.compare('K', 'uniform', fixed).diff;
    console.log('regression diff', JSON.stringify(d));
  }
})();
