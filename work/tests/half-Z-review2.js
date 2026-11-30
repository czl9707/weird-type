'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const base = JSON.parse(JSON.stringify(spec.chars.Z));
const mod = JSON.parse(JSON.stringify(base));
mod.adds[1].rect.x1 = 2;        // was 2.5 — swallowed by add3
mod.adds[3].rect.y1 = 5;        // was 4.5 — swallowed by add7 below y=720; keeps tl L at r=100
mod.adds[3].corners.bl = 'S';   // add4 now reaches (0,900); round it like add7's bl so the
                                // corner cut is not refilled
mod.adds.splice(4, 1);          // add5 fully inside grown add6
mod.adds[4].rect.x1 = 4;        // was 3.5 — edge interior via add3 / sub2 / add7
mod.adds[4].rect.y0 = 2;        // was 2.5 — edge interior via add3 / subtracted by sub1
mod.adds[4].rect.y1 = 4;        // was 4.5 — swallowed by add7
mod.adds[4].corners = {};       // tr/br/bl S sat on swallowed corners

(async () => {
  const vm = await rb.verify('Z', mod);
  const pm = await lib.pixelIou('Z', 'uniform', mod);
  const A = await lib.cellMask(base, 'uniform');
  const B = await lib.cellMask(mod, 'uniform');
  let n = 0;
  for (let i = 0; i < A.length; i++) {
    if ((A[i] / 255 >= 0.55) !== (B[i] / 255 >= 0.55)) { n++; console.log('diff cell', i % 40, Math.floor(i / 40)); }
  }
  console.log('mod verify', { iou: vm.iou, strictMissing: vm.strictMissing.length, strictExtra: vm.strictExtra.length, lingering: vm.lingering, badEdges: vm.badEdges, ok: vm.ok });
  if (vm.strictExtra.length) console.log('strictExtra', JSON.stringify(vm.strictExtra));
  if (vm.strictMissing.length) console.log('strictMissing', JSON.stringify(vm.strictMissing));
  console.log('mod pixelIou', JSON.stringify(pm));
  console.log('cells differing from base render:', n);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
