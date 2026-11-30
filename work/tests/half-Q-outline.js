'use strict';
const { outline } = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/extract');
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
(async () => {
  const f = await rb.facts('Q');
  const Qpx = 15;
  console.log('vx units:', [...f.vx.entries()].map(([x, s]) => [x / Qpx, (s[0] / Qpx).toFixed(2), (s[1] / Qpx).toFixed(2)]));
  console.log('hy units:', [...f.hy.entries()].map(([y, s]) => [y / Qpx, (s[0] / Qpx).toFixed(2), (s[1] / Qpx).toFixed(2)]));
  console.log('arcs:', f.arcs.map(a => ({ cx: a.corner.x / Qpx, cy: a.corner.y / Qpx, rx: a.rx, convex: a.convex })));
})();
