'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const base = JSON.parse(JSON.stringify(spec.chars.Z));
const mod = JSON.parse(JSON.stringify(base));
// all .5 edges in Z are construction-only: the original outline has no boundary at
// any half-cell coordinate (checked vx/hy of Union-27.svg)
mod.adds[1].rect.x1 = 2;   // was 2.5, swallowed by add3 (x 2..5, y 0..3)
mod.adds[3].rect.y1 = 5;   // was 4.5, swallowed by add7; 5 keeps the tl L clamp at 100
mod.adds.splice(4, 1);     // add5 (1.5..2.5, 1.5..3.5) fully inside grown add6
mod.adds[4].rect.x0 = 1;   // was 1 — unchanged
mod.adds[4].rect.x1 = 4;   // was 3.5, right edge interior via add3/sub2/add7
mod.adds[4].rect.y0 = 2;   // was 2.5, top edge interior via add3 / subtracted by sub1
mod.adds[4].rect.y1 = 4;   // was 4.5, swallowed by add7
mod.adds[4].corners = {};  // tr/br/bl S sat on swallowed corners (strictExtra)

(async () => {
  const vb = await rb.verify('Z', base);
  const vm = await rb.verify('Z', mod);
  const pb = await lib.pixelIou('Z', 'uniform', base);
  const pm = await lib.pixelIou('Z', 'uniform', mod);
  const cmp = await lib.compare('Z', 'uniform', mod);
  console.log('base verify', { iou: vb.iou, strictMissing: vb.strictMissing.length, strictExtra: vb.strictExtra.length, lingering: vb.lingering, badEdges: vb.badEdges, ok: vb.ok });
  console.log('base strictExtra', JSON.stringify(vb.strictExtra));
  console.log('mod  verify', { iou: vm.iou, strictMissing: vm.strictMissing.length, strictExtra: vm.strictExtra.length, lingering: vm.lingering, badEdges: vm.badEdges, ok: vm.ok });
  console.log('mod  strictMissing', JSON.stringify(vm.strictMissing));
  console.log('mod  strictExtra', JSON.stringify(vm.strictExtra));
  console.log('base pixelIou', JSON.stringify(pb));
  console.log('mod  pixelIou', JSON.stringify(pm));
  console.log('mod diff', JSON.stringify(cmp.diff).slice(0, 2000));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
