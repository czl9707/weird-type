'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const base = JSON.parse(JSON.stringify(spec.chars.S));
const mod = JSON.parse(JSON.stringify(base));
mod.adds[4].rect.y0 = 3; // was 2.5, structural edge swallowed by add1/add3

(async () => {
  const vb = await rb.verify('S', base);
  const vm = await rb.verify('S', mod);
  const pb = await lib.pixelIou('S', 'uniform', base);
  const pm = await lib.pixelIou('S', 'uniform', mod);
  const cmp = await lib.compare('S', 'uniform', mod);
  console.log('base verify', { iou: vb.iou, strictMissing: vb.strictMissing, strictExtra: vb.strictExtra, lingering: vb.lingering, badEdges: vb.badEdges, ok: vb.ok });
  console.log('mod  verify', { iou: vm.iou, strictMissing: vm.strictMissing, strictExtra: vm.strictExtra, lingering: vm.lingering, badEdges: vm.badEdges, ok: vm.ok });
  console.log('base pixelIou', pb);
  console.log('mod  pixelIou', pm);
  console.log('mod diff', JSON.stringify(cmp.diff).slice(0, 2000));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
