const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');

const base = require('/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json').chars.U;
const cand = JSON.parse(JSON.stringify(base));
cand.adds[2].rect.y0 = 3;

(async () => {
  for (const [name, spec] of [['base', base], ['cand', cand]]) {
    const v = await rb.verify('U', spec);
    const iou = await lib.pixelIou('U', 'uniform', spec);
    console.log(name, JSON.stringify({
      iou: v.iou, pixelIou: iou, strictMissing: v.strictMissing,
      strictExtra: v.strictExtra, lingering: v.lingering,
      badEdges: v.badEdges, joints: v.joints, ok: v.ok,
    }));
  }
  const d = await lib.compare('U', 'uniform', cand).diff;
  console.log('diff base->cand:', JSON.stringify(d));
})();
