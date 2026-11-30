'use strict';
const { outline } = require('../lib/extract');
const fs = require('fs');
const path = require('path');
const ROOT = '/home/zain_chen/kiyo-n-zane/obese-type/chars';
const svg = fs.readFileSync(path.join(ROOT, 'uniform-grid', 'Union-24.svg'), 'utf8');
const o = outline(svg);
console.log('vx:', [...o.vx.entries()]);
console.log('hy:', [...o.hy.entries()]);
