const fs = require('fs');
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const spec = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
const base = spec.chars.R;

// Design-rule fix: every .5 edge in R is construction-only (original outline
// has no boundary at 180/420/450/810 px). B2 left edge is swallowed by the
// stem; B4 shrinks to exactly its unique contribution, the junction band
// x2..3 y3..4 (its other reaches were covered by B1/B2/B3 or cut by sub2).
const fixed = {
  adds: [
    base.adds[0],
    { rect: { x0: 2, x1: 5, y0: 0, y1: 3 }, corners: { tr: 'L', br: 'L' } },
    base.adds[2],
    { rect: { x0: 2, x1: 3, y0: 3, y1: 4 }, corners: {} },
  ],
  subs: base.subs,
};

(async () => {
  const vb = await rb.verify('R', base);
  console.log('BASE  iou', vb.iou, 'ok', vb.ok, 'strictMissing', vb.strictMissing.length, 'strictExtra', vb.strictExtra.length, 'lingering', vb.lingering, 'badEdges', JSON.stringify(vb.badEdges), 'joints', JSON.stringify(vb.joints));
  const vf = await rb.verify('R', fixed);
  console.log('FIXED iou', vf.iou, 'ok', vf.ok, 'strictMissing', vf.strictMissing.length, 'strictExtra', vf.strictExtra.length, 'lingering', vf.lingering, 'badEdges', JSON.stringify(vf.badEdges), 'joints', JSON.stringify(vf.joints));

  const pb = await lib.pixelIou('R', 'uniform', base);
  const pf = await lib.pixelIou('R', 'uniform', fixed);
  console.log('pixelIou base', pb, 'fixed', pf);

  const db = await lib.compare('R', 'uniform', base);
  const df = await lib.compare('R', 'uniform', fixed);
  console.log('diff base', JSON.stringify(db.diff));
  console.log('diff fixed', JSON.stringify(df.diff));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
