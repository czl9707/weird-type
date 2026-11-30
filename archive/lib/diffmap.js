'use strict';

// Diff map: original vs spec-rendered, per char.
const fs = require('fs');
const path = require('path');
const { rasterize } = require('./raster');
const { renderSvg } = require('./render');

const ROOT = '/home/zain_chen/kiyo-n-zane/obese-type/chars';
const spec = JSON.parse(fs.readFileSync('/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json', 'utf8'));
const FILL = 0.55, COLS = 40, ROWS = 60;
const NAMES = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z';
const fileOf = ch => (ch === 'A' ? 'Union.svg' : 'Union-' + NAMES.indexOf(ch) + '.svg');

(async () => {
  for (const ch of process.argv.slice(2)) {
    const grid = spec.grids['uniform-grid'];
    const out = renderSvg(spec.chars[ch], grid.x, grid.y);
    const A = await rasterize(fs.readFileSync(path.join(ROOT, 'uniform-grid', fileOf(ch)), 'utf8'));
    const B = await rasterize(out);
    console.log('== ' + ch + '  (O=missing in render, +=extra in render)');
    for (let r = 0; r < ROWS; r++) {
      let line = '';
      for (let c = 0; c < COLS; c++) {
        const a = A[r * COLS + c] / 255 >= FILL, b = B[r * COLS + c] / 255 >= FILL;
        line += a && b ? '.' : a ? 'O' : b ? '+' : ' ';
      }
      console.log(String(r).padStart(2) + ' ' + line);
    }
    
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
