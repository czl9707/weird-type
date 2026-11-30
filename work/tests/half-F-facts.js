'use strict';
const rb = require('../lib/rebuild');
(async () => {
  const f = await rb.facts('F');
  console.log('grid ux px:', f.ux.map(v => Math.round(v)));
  console.log('grid uy px:', f.uy.map(v => Math.round(v)));
  console.log('vx (vertical outline lines, px):', JSON.stringify(f.vx));
  console.log('hy (horizontal outline lines, px):', JSON.stringify(f.hy));
  for (const a of f.arcs) {
    console.log('arc', { cx: Math.round(a.center.x), cy: Math.round(a.center.y), corner: [Math.round(a.corner.x), Math.round(a.corner.y)], r: a.rx, convex: a.convex });
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
