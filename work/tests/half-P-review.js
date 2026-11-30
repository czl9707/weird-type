'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const base = require('../extract/spec.json').chars.P;

const cand = {
  adds: [
    base.adds[0],
    base.adds[1],
    { rect: { x0: 2, x1: 3, y0: 3, y1: 4 }, corners: {} },
  ],
  subs: base.subs,
};

(async () => {
  for (const [name, spec] of [['base', base], ['cand', cand]]) {
    const v = await rb.verify('P', spec);
    const iou = await lib.pixelIou('P', 'uniform', spec);
    console.log(name, 'iou', v.iou.toFixed(6), 'strictMissing', v.strictMissing,
      'strictExtra', v.strictExtra, 'lingering', v.lingering, 'badEdges',
      JSON.stringify(v.badEdges), 'joints', v.joints, 'ok', v.ok,
      'pixIou', typeof iou === 'number' ? iou.toFixed(6) : JSON.stringify(iou));
  }
  const d = await lib.compare('P', 'uniform', cand);
  console.log('cand-vs-original diff:', JSON.stringify(d.diff));
})().catch(e => { console.error(e); process.exit(1); });
