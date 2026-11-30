'use strict';
const extract = require('../lib/extract');
const fs = require('fs');
(async () => {
  const idx = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'.indexOf('Z');
  const svg = fs.readFileSync(`../chars/uniform-grid/Union-${idx}.svg`, 'utf8');
  const o = extract.outline(svg);
  console.log('vx:', JSON.stringify([...o.vx.entries()]));
  console.log('hy:', JSON.stringify([...o.hy.entries()]));
  for (const a of o.arcs) {
    console.log('arc', { cx: a.center.x, cy: a.center.y, corner: [a.corner.x, a.corner.y], rx: a.rx, ry: a.ry });
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
