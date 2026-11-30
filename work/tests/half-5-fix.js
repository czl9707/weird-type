'use strict';
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');
const spec = lib.loadSpec().chars['5'];

const mod = JSON.parse(JSON.stringify(spec));
mod.adds[2].rect.x1 = 3;
mod.adds[2].rect.y1 = 2;

(async () => {
  const v = await rb.verify('5', mod);
  console.log('modified verify', JSON.stringify({
    iou: v.iou, strictMissing: v.strictMissing, strictExtra: v.strictExtra,
    lingering: v.lingering, badEdges: v.badEdges, joints: v.joints, ok: v.ok }));
  const piou = await lib.pixelIou('5', 'uniform', mod);
  console.log('modified pixelIou', piou);
  const cmp = await lib.compare('5', 'uniform', mod);
  console.log('missing', JSON.stringify(cmp.missing), 'extra', JSON.stringify(cmp.extra));
  process.exit(0);
})();
