const fs = require('fs');
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const spec = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
const base = spec.chars.R;

// V2: all-integer overlap topology like the base. B2 left edge into the stem;
// B4 spans the junction plus the notch column (sub2 carves it back, its S
// corners keep the round fills).
const v2 = {
  adds: [
    base.adds[0],
    { rect: { x0: 1, x1: 5, y0: 0, y1: 3 }, corners: { tr: 'L', br: 'L' } },
    base.adds[2],
    { rect: { x0: 1, x1: 4, y0: 2, y1: 5 }, corners: {} },
  ],
  subs: base.subs,
};

// V3: same as V2 but B2 abuts the stem at x2.
const v3 = {
  adds: [
    base.adds[0],
    { rect: { x0: 2, x1: 5, y0: 0, y1: 3 }, corners: { tr: 'L', br: 'L' } },
    base.adds[2],
    { rect: { x0: 1, x1: 4, y0: 2, y1: 5 }, corners: {} },
  ],
  subs: base.subs,
};

(async () => {
  for (const [name, s] of [['V2', v2], ['V3', v3]]) {
    const v = await rb.verify('R', s);
    const p = await lib.pixelIou('R', 'uniform', s);
    const c = await lib.compare('R', 'uniform', s);
    console.log(name, 'iou', v.iou, 'ok', v.ok, 'missing', v.strictMissing.length, 'extra', v.strictExtra.length, 'lingering', v.lingering, 'badEdges', JSON.stringify(v.badEdges), 'joints', v.joints, 'pixel', p, 'diffRowsChanged', c.diff.trim().split('\n').filter(l => /[XO]/.test(l)).length);
  }
  const vb = await rb.verify('R', base);
  const cb = await lib.compare('R', 'uniform', base);
  console.log('BASE iou', vb.iou, 'joints', vb.joints, 'diffRowsChanged', cb.diff.trim().split('\n').filter(l => /[XO]/.test(l)).length);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
