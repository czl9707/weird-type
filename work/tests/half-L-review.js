'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const baseline = spec.chars.L;
const candidate = {
  adds: [baseline.adds[0], baseline.adds[1]],
  subs: baseline.subs,
};

(async () => {
  for (const [name, s] of [['baseline', baseline], ['candidate', candidate]]) {
    const v = await rb.verify('L', s);
    const iou = await lib.pixelIou('L', 'uniform', s);
    console.log(name, JSON.stringify({
      ok: v.ok, iou: v.iou, strictMissing: v.strictMissing, strictExtra: v.strictExtra,
      lingering: v.lingering, badEdges: v.badEdges, pixelIou: iou,
    }));
  }
})();
