'use strict';
// Test integer-only variants: C (move swallowed half edges to integers) and
// S (inspect spec, build integer-only alternative).
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const { renderSvg } = require('../lib/render');

const spec = lib.loadSpec();
const clone = c => JSON.parse(JSON.stringify(c));

function showS(cs) {
  for (const ln of ['adds', 'subs'])
    (cs[ln] || []).forEach((s, i) => console.log(' ', ln + i, JSON.stringify(s.rect), JSON.stringify(s.corners || {})));
}

(async () => {
  // C variant: swallowed edges 1.5 -> 2, 3.5 -> 3
  const cvar = clone(spec.chars.C);
  cvar.adds[0].rect.y1 = 2;
  cvar.adds[1].rect.y0 = 3;
  const cv = await rb.verify('C', cvar);
  const cpi = await lib.pixelIou('C', 'uniform', cvar);
  console.log('C variant:', 'iou=' + cv.iou.toFixed(6), 'ok=' + cv.ok, 'sm=' + cv.strictMissing.length, 'se=' + cv.strictExtra.length, 'ling=' + cv.lingering, 'be=' + cv.badEdges.length, 'pixelIou=' + cpi.toFixed(6));

  console.log('S spec:');
  showS(spec.chars.S);
  const sv = await rb.verify('S', spec.chars.S);
  console.log('S current:', 'iou=' + sv.iou.toFixed(6), 'ok=' + sv.ok, 'sm=', JSON.stringify(sv.strictMissing), 'se=', JSON.stringify(sv.strictExtra));
})().catch(e => { console.error(e); process.exit(1); });
