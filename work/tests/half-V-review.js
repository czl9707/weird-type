'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const cur = JSON.parse(JSON.stringify(spec.chars.V));
const cand = JSON.parse(JSON.stringify(cur));
cand.adds[2].rect.y0 = 3;

function edges(s) {
  const out = [];
  for (const listName of ['adds', 'subs'])
    for (const [i, sh] of (s[listName] || []).entries())
      for (const k of ['x0', 'x1', 'y0', 'y1'])
        if (!Number.isInteger(sh.rect[k])) out.push(`${listName}[${i}].${k}=${sh.rect[k]}`);
  return out;
}
console.log('current .5 edges:', edges(cur));
console.log('candidate .5 edges:', edges(cand));

(async () => {
  const f = await rb.facts('V');
  const uy = f.uy;
  const y25px = uy[2] + 0.5 * (uy[3] - uy[2]);
  console.log('uy:', uy.join(','));
  console.log('y=2.5u in px:', y25px);
  console.log('original horizontal outline lines (hy):');
  for (const [y, span] of [...f.hy.entries()].sort((a, b) => a[0] - b[0]))
    console.log('  y=', y, 'xspan', span.join('..'));
  console.log('original arcs:');
  for (const a of f.arcs)
    console.log('  corner', a.corner.x, a.corner.y, 'r', a.rx, a.ry, a.convex ? 'convex' : 'concave');

  const vBase = await rb.verify('V', cur);
  console.log('baseline verify:', JSON.stringify({ iou: vBase.iou, sm: vBase.strictMissing.length, se: vBase.strictExtra.length, ling: vBase.lingering, be: vBase.badEdges, ok: vBase.ok }));
  const vCand = await rb.verify('V', cand);
  console.log('candidate verify:', JSON.stringify({ iou: vCand.iou, sm: vCand.strictMissing.length, se: vCand.strictExtra.length, ling: vCand.lingering, be: vCand.badEdges, ok: vCand.ok }));

  const pBase = await lib.pixelIou('V', 'uniform', cur);
  const pCand = await lib.pixelIou('V', 'uniform', cand);
  console.log('pixelIou baseline', pBase, 'candidate', pCand);
  const d = await lib.compare('V', 'uniform', cand).diff;
  console.log('candidate vs original diff:', JSON.stringify(d));
})().catch(e => { console.error(e); process.exit(1); });
