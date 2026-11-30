'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const baseline = spec.chars.L;
const candidate = {
  adds: [
    baseline.adds[0],
    baseline.adds[1],
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} },
  ],
  subs: baseline.subs,
};

(async () => {
  const v = await rb.verify('L', candidate);
  const px = await lib.pixelIou('L', 'uniform', candidate);
  console.log(JSON.stringify({
    ok: v.ok, iou: v.iou, strictMissing: v.strictMissing, strictExtra: v.strictExtra,
    lingering: v.lingering, badEdges: v.badEdges, joints: v.joints, pixelIou: px,
  }, null, 1));
})();
