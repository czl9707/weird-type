'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');
const cur = JSON.parse(JSON.stringify(spec.chars.V));
const cand = JSON.parse(JSON.stringify(cur));
cand.adds[2].rect.y0 = 2;
(async () => {
  const vBase = await rb.verify('V', cur);
  const vCand = await rb.verify('V', cand);
  const fmt = v => JSON.stringify({ iou: v.iou, sm: v.strictMissing, se: v.strictExtra.length, ling: v.lingering, be: v.badEdges, ok: v.ok });
  console.log('baseline:', fmt(vBase));
  console.log('y0=2   :', fmt(vCand));
  console.log('pixelIou baseline', await lib.pixelIou('V', 'uniform', cur), 'y0=2', await lib.pixelIou('V', 'uniform', cand));
})().catch(e => { console.error(e); process.exit(1); });
