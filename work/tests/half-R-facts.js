const fs = require('fs');
const rb = require('../lib/rebuild');
const lib = require('../lib/extract');

(async () => {
  const f = await rb.facts('R');
  const { outline } = lib;
  const o = outline(f.svg);
  const out = {
    arcs: f.arcs.map(a => ({
      corner: a.corner, center: a.center, convex: a.convex,
      r: a.r, start: a.start, end: a.end, sweep: a.sweep
    })),
    vx: o.vx, hy: o.hy,
  };
  fs.writeFileSync(__dirname + '/half-R-facts.json', JSON.stringify(out, null, 1));
  console.log('arcs', out.arcs.length, 'vx', o.vx, 'hy', o.hy);
})();
