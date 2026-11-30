'use strict';
// Half-cell review for char W: bottom blocks carry y0=2.5 (interior construction)
// and x0/x1=2.5 (peak apex pinned at u2.5 by original arcs at corner (300,900)).
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const cur = require('../extract/spec.json').chars.W;

const mod = JSON.parse(JSON.stringify(cur));
for (const b of mod.adds.slice(3)) b.rect.y0 = 2;

(async () => {
  const vCur = await rb.verify('W', cur);
  console.log('current :', JSON.stringify({
    iou: vCur.iou, strictMissing: vCur.strictMissing.length,
    strictExtra: vCur.strictExtra.length, lingering: vCur.lingering,
    badEdges: vCur.badEdges, ok: vCur.ok,
  }));
  const vMod = await rb.verify('W', mod);
  console.log('modified:', JSON.stringify({
    iou: vMod.iou, strictMissing: vMod.strictMissing.length,
    strictExtra: vMod.strictExtra.length, lingering: vMod.lingering,
    badEdges: vMod.badEdges, ok: vMod.ok,
  }));
  const pCur = await lib.pixelIou('W', 'uniform', cur);
  const pMod = await lib.pixelIou('W', 'uniform', mod);
  console.log('pixelIou current :', pCur);
  console.log('pixelIou modified:', pMod);

  // control: seam moved to integer x=2 must break strict arcs (proves x=2.5 is pinned)
  const moved = JSON.parse(JSON.stringify(mod));
  moved.adds[3].rect.x1 = 2;
  moved.adds[4].rect.x0 = 2;
  const vMoved = await rb.verify('W', moved);
  console.log('seam x=2 control:', JSON.stringify({
    iou: vMoved.iou, strictMissing: vMoved.strictMissing.length,
    strictExtra: vMoved.strictExtra.length, ok: vMoved.ok,
  }));
})().catch(e => { console.error(e); process.exit(1); });
