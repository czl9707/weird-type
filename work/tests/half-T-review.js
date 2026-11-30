'use strict';
// Half-cell edge review for char 'T'.
// Current spec .5 edges: add#2 x0=1.5, x1=3.5 (y0..2) — junction block between
// bar and stem; its wings (x1.5..2, x3..3.5 @ y1..2) are fully covered by the
// two subs. Check original outline for true half-snaps, then test integer variant.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json').chars['T'];

const cand = JSON.parse(JSON.stringify(spec));
cand.adds[1].rect.x0 = 1;
cand.adds[1].rect.x1 = 4;

function brief(r) {
  return JSON.stringify({ iou: r.iou, sm: r.strictMissing.length, se: r.strictExtra.length, ling: r.lingering, be: r.badEdges.length, ok: r.ok });
}

(async () => {
  const f = await rb.facts('T');
  const u2pxX = u => f.ux[u];
  console.log('grid x lines:', f.ux.join(','));
  console.log('vertical outline lines (px):', [...f.vx.keys()].map(k => k + '→' + JSON.stringify(f.vx.get(k))).join('  '));
  console.log('horizontal outline lines (px):', [...f.hy.keys()].map(k => k + '→' + JSON.stringify(f.hy.get(k))).join('  '));
  const halfX = [u2pxX(1.5), u2pxX(3.5)];
  console.log('px of units 1.5/3.5:', halfX.join(','));
  for (const px of halfX) {
    const hit = [...f.vx.keys()].find(k => Math.abs(k - px) <= 0.6);
    console.log('unit', px, 'on original vertical outline?', hit !== undefined ? 'YES span ' + JSON.stringify(f.vx.get(hit)) : 'no');
  }
  console.log('arcs:', JSON.stringify(f.arcs.map(a => ({ c: [a.corner.x, a.corner.y], r: a.r, convex: a.convex }))));

  const base = await rb.verify('T', spec);
  console.log('BASE ', brief(base));
  const bp = await lib.pixelIou('T', 'uniform', spec);
  console.log('BASE pixelIou', bp);

  const cv = await rb.verify('T', cand);
  console.log('CAND ', brief(cv));
  const cp = await lib.pixelIou('T', 'uniform', cand);
  console.log('CAND pixelIou', cp);
  if (!cv.ok || cp < bp - 1e-9) {
    console.log('CAND diff:', JSON.stringify(await lib.compare('T', 'uniform', cand).then ? await (async () => 0)() : 0));
  }
})().catch(e => { console.error(e); process.exit(1); });
