const fs = require('fs');
const rb = require('../lib/rebuild');
const { outline } = require('../lib/extract');

(async () => {
  const svg = fs.readFileSync('/home/zain_chen/kiyo-n-zane/obese-type/chars/uniform-grid/Union-18.svg', 'utf8');
  const o = outline(svg);
  console.log('direct arcs:', o.arcs.map(a => `(${a.corner.x},${a.corner.y}) r${a.rx}`).join(' '));
  const f = await rb.facts('R');
  console.log('facts arcs:', f.arcs.map(a => `(${a.corner.x},${a.corner.y}) convex=${a.convex}`).join(' '));
  console.log('same svg?', svg === f.svg);
  process.exit(0);
})();
