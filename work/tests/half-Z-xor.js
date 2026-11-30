'use strict';
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const base = JSON.parse(JSON.stringify(spec.chars.Z));
const mod = JSON.parse(JSON.stringify(base));
mod.adds[1].rect.x1 = 2;
mod.adds[3].rect.y1 = 5;
mod.adds.splice(4, 1);
mod.adds[4].rect.x1 = 4;
mod.adds[4].rect.y0 = 2;
mod.adds[4].rect.y1 = 4;
mod.adds[4].corners = {};

(async () => {
  const A = await lib.cellMask(base, 'uniform'); // base render
  const B = await lib.cellMask(mod, 'uniform');  // mod render
  // diffMap: 'O' = A only (base), '+' = B only (mod)
  console.log(lib.diffMap(A, B));
  let n = 0;
  for (let i = 0; i < A.length; i++) {
    const a = A[i] / 255 >= 0.55, b = B[i] / 255 >= 0.55;
    if (a !== b) n++;
    if (a !== b && n <= 12) {
      console.log('diff cell', i % 40, Math.floor(i / 40), 'baseOnly', a);
    }
  }
  console.log('total differing cells:', n);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
