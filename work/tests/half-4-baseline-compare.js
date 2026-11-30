'use strict';
const lib = require('../lib/charlib');
(async () => {
  const cmp = await lib.compare('4', 'uniform', undefined);
  console.log('BASE iou', cmp.iou);
  console.log('BASE missing:', JSON.stringify(cmp.missing));
  console.log('BASE extra:', JSON.stringify(cmp.extra));
})().catch(e => { console.error(e); process.exit(1); });
