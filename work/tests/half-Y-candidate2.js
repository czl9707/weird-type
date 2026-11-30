const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const cand = {
  adds: [
    spec.chars.Y.adds[0],
    spec.chars.Y.adds[1],
    { rect: { x0: 1, x1: 4, y0: 1, y1: 4 }, corners: {} },
    Object.assign({}, spec.chars.Y.adds[3], { rect: Object.assign({}, spec.chars.Y.adds[3].rect, { y0: 2 }) }),
  ],
  subs: spec.chars.Y.subs,
};

(async () => {
  const base = await rb.verify('Y', spec.chars.Y);
  const c = await rb.verify('Y', cand);
  const fmt = v => ({ iou: v.iou, ok: v.ok, lingering: v.lingering, badEdges: v.badEdges,
    sm: v.strictMissing.length, se: v.strictExtra.length });
  console.log('baseline:', JSON.stringify(fmt(base)));
  console.log('candidate:', JSON.stringify(fmt(c)));
  const piB = await lib.pixelIou('Y', 'uniform', spec.chars.Y);
  const piC = await lib.pixelIou('Y', 'uniform', cand);
  console.log('pixelIou baseline:', piB, 'candidate:', piC);
  const cmp = await lib.compare('Y', 'uniform', cand);
  console.log('diff candidate vs original (want empty):', JSON.stringify(cmp.diff));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
