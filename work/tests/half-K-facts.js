'use strict';
const rb = require('../lib/rebuild');
(async () => {
  const f = await rb.facts('K');
  console.log('ux', f.ux, '\nuy', f.uy);
  console.log('vx', f.vx);
  console.log('hy', f.hy);
  console.log('arcs', JSON.stringify(f.arcs, null, 1));
})();
