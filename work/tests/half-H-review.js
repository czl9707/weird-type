'use strict';
// Review .5 edges of chars['H']: are they true half-cell snaps or construction-only?
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const cur = JSON.parse(JSON.stringify(spec.chars['H']));

// Candidate: crossbar add block at 1.5..3.5 x 1.5..3.5 is swallowed by the stems
// outside x2..3, and subs already cut the middle column at y2/y3. Its only visible
// contribution is the square 2..3 x 2..3. Retarget to integers.
const mod = JSON.parse(JSON.stringify(cur));
mod.adds[1] = { rect: { x0: 1, x1: 4, y0: 1, y1: 4 }, corners: {} };

(async () => {
  const f = await rb.verify('H', cur);
  const m = await rb.verify('H', mod);
  console.log('cur :', JSON.stringify({ iou: f.iou, strictMissing: f.strictMissing, strictExtra: f.strictExtra, lingering: f.lingering, badEdges: f.badEdges, joints: f.joints, ok: f.ok }));
  console.log('mod :', JSON.stringify({ iou: m.iou, strictMissing: m.strictMissing, strictExtra: m.strictExtra, lingering: m.lingering, badEdges: m.badEdges, joints: m.joints, ok: m.ok }));
  const pc = await lib.pixelIou('H', 'uniform', cur);
  const pm = await lib.pixelIou('H', 'uniform', mod);
  console.log('pixelIou cur:', pc, 'mod:', pm);
  const dc = await lib.compare('H', 'uniform', cur);
  const dm = await lib.compare('H', 'uniform', mod);
  console.log('diff cur:', JSON.stringify(dc.diff));
  console.log('diff mod:', JSON.stringify(dm.diff));
})();
