'use strict';
const extract = require('../lib/extract');
const fs = require('fs');
(async () => {
  const svg = fs.readFileSync('../chars/uniform-grid/Union-19.svg', 'utf8');
  const o = extract.outline(svg);
  console.log(JSON.stringify(o, null, 1).slice(0, 6000));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
