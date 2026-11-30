'use strict';
const rb = require('../lib/rebuild');
(async () => {
  const f = await rb.facts('S');
  console.log('grid ux px:', JSON.stringify(f.ux));
  console.log('grid uy px:', JSON.stringify(f.uy));
  console.log('vx:', JSON.stringify(f.vx));
  console.log('hy:', JSON.stringify(f.hy));
  for (const a of f.arcs) {
    console.log('arc', { cx: a.center.x, cy: a.center.y, corner: [a.corner.x, a.corner.y], rx: a.rx, ry: a.ry, convex: a.convex });
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
