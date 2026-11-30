const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const candidate = JSON.parse(JSON.stringify(spec));
candidate.chars.N.adds[2] = { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} };
candidate.chars.N.adds[5] = { rect: { x0: 3, x1: 4, y0: 1, y1: 3 }, corners: {} };

(async () => {
  const base = await rb.verify('N', spec.chars.N);
  console.log('baseline', JSON.stringify({
    iou: base.iou, strictMissing: base.strictMissing, strictExtra: base.strictExtra,
    lingering: base.lingering, badEdges: base.badEdges, joints: base.joints, ok: base.ok,
  }));

  const cand = await rb.verify('N', candidate.chars.N);
  console.log('candidate', JSON.stringify({
    iou: cand.iou, strictMissing: cand.strictMissing, strictExtra: cand.strictExtra,
    lingering: cand.lingering, badEdges: cand.badEdges, joints: cand.joints, ok: cand.ok,
  }));

  const pBase = await lib.pixelIou('N', 'uniform', spec.chars.N);
  const pCand = await lib.pixelIou('N', 'uniform', candidate.chars.N);
  console.log('pixelIou baseline', pBase, 'candidate', pCand);

  const dBase = await lib.compare('N', 'uniform', spec.chars.N);
  const dCand = await lib.compare('N', 'uniform', candidate.chars.N);
  console.log('diff baseline', JSON.stringify(dBase.diff));
  console.log('diff candidate', JSON.stringify(dCand.diff));
})().catch(e => { console.error(e); process.exit(1); });
