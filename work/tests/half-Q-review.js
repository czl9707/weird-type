'use strict';
// Half-edge review for char 'Q': only .5 edge is tail add y0=3.5.
// Original outline has no boundary at y=3.5u (630px) — edge is interior
// (block1 covers x0..5 y0..4 above it). Rule says integer; y0=3 keeps
// h/2 = 180px >= 100 so the L corners at (0,5),(3,5) clamp identically.
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');

const base = require('/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json').chars.Q;
const cand = JSON.parse(JSON.stringify(base));
cand.adds[1].rect.y0 = 3;

(async () => {
  const vB = await rb.verify('Q', base);
  const vC = await rb.verify('Q', cand);
  const pB = await lib.pixelIou('Q', 'uniform', base);
  const pC = await lib.pixelIou('Q', 'uniform', cand);
  console.log('base :', JSON.stringify({ iou: vB.iou, miss: vB.strictMissing.length, extra: vB.strictExtra.length, ling: vB.lingering, bad: vB.badEdges, ok: vB.ok, pix: pB }));
  console.log('cand :', JSON.stringify({ iou: vC.iou, miss: vC.strictMissing.length, extra: vC.strictExtra.length, ling: vC.lingering, bad: vC.badEdges, ok: vC.ok, pix: pC }));
  const d = await lib.compare('Q', 'uniform', cand).diff;
  console.log('diff len:', d.length);
  process.exit(0);
})();
