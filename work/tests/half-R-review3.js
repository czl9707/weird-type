const fs = require('fs');
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const spec = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
const base = spec.chars.R;

// Final candidate: every edge integer. B2 tucks to x2; B4 is exactly the
// notch column x2..3 from the junction (y3) to the baseline (y5), wide enough
// for sub2's rounded top corners, never covering B1/B3 bottom corner cuts.
const fixed = {
  adds: [
    base.adds[0],
    { rect: { x0: 2, x1: 5, y0: 0, y1: 3 }, corners: { tr: 'L', br: 'L' } },
    base.adds[2],
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} },
  ],
  subs: base.subs,
};

(async () => {
  const v = await rb.verify('R', fixed);
  const p = await lib.pixelIou('R', 'uniform', fixed);
  console.log('FIXED iou', v.iou, 'ok', v.ok, 'missing', v.strictMissing.length, 'extra', v.strictExtra.length, 'lingering', v.lingering, 'badEdges', JSON.stringify(v.badEdges), 'joints', v.joints, 'pixel', p);
  const vb = await rb.verify('R', base);
  console.log('BASE  iou', vb.iou, 'ok', vb.ok, 'joints', vb.joints);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
