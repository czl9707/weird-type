'use strict';
// Baseline + candidate verification for char '4'.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json').chars['4'];

(async () => {
  const t0 = Date.now();
  const base = await rb.verify('4', spec);
  console.log('BASE verify', JSON.stringify({ iou: base.iou, sm: base.strictMissing.length, se: base.strictExtra.length, ling: base.lingering, be: base.badEdges.length, ok: base.ok }, null, 0), (Date.now() - t0) + 'ms');
  const p0 = Date.now();
  const piou = await lib.pixelIou('4', 'uniform', spec);
  console.log('BASE pixelIou', piou, (Date.now() - p0) + 'ms');
})().catch(e => { console.error(e); process.exit(1); });
