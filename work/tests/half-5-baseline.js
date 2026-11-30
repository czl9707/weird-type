'use strict';
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');
const spec = lib.loadSpec().chars['5'];

(async () => {
  const v = await rb.verify('5', spec);
  console.log('baseline verify', JSON.stringify({
    iou: v.iou, strictMissing: v.strictMissing.length, strictExtra: v.strictExtra.length,
    lingering: v.lingering, badEdges: v.badEdges, ok: v.ok }));
  const piou = await lib.pixelIou('5', 'uniform', spec);
  console.log('baseline pixelIou', piou);
  const f = await rb.facts('5');
  console.log('ux', JSON.stringify(f.ux));
  console.log('uy', JSON.stringify(f.uy));
  console.log('vx', JSON.stringify(f.vx));
  console.log('hy', JSON.stringify(f.hy));
  console.log('arcs', JSON.stringify(f.arcs.map(a => ({
    corner: [a.corner.x, a.corner.y], center: [a.center.x, a.center.y], r: a.rx, convex: a.convex }))));
})();
