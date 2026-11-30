const rb = require('../lib/rebuild');
const spec = require('../extract/spec.json');

(async () => {
  const f = await rb.facts('Y', 'uniform');
  console.log('original arcs (corner, r, convex):');
  for (const a of f.arcs) console.log(' ', a.corner.x, a.corner.y, a.rx, a.convex ? 'add' : 'sub');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
