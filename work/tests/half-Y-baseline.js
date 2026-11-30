const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

(async () => {
  const v = await rb.verify('Y', spec.chars.Y);
  console.log('verify:', JSON.stringify({
    iou: v.iou, ok: v.ok, lingering: v.lingering, joints: v.joints, badEdges: v.badEdges,
    strictMissing: v.strictMissing, strictExtra: v.strictExtra,
  }, null, 1));
  const pi = await lib.pixelIou('Y', 'uniform', spec.chars.Y);
  console.log('pixelIou:', pi);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
