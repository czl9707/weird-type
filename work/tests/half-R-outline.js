const fs = require('fs');
const { outline } = require('../lib/extract');
const svg = fs.readFileSync('/home/zain_chen/kiyo-n-zane/obese-type/chars/uniform-grid/Union-18.svg', 'utf8');
const o = outline(svg);
console.log(JSON.stringify(o.arcs, null, 1));
console.log('vx', JSON.stringify([...o.vx]));
console.log('hy', JSON.stringify([...o.hy]));
process.exit(0);
