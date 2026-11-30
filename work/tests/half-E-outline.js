const fs = require('fs');
const { outline } = require('../lib/extract');

const GRID = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'.indexOf('E');
const svg = fs.readFileSync(`/home/zain_chen/kiyo-n-zane/obese-type/chars/uniform-grid/Union-${GRID}.svg`, 'utf8');
const o = outline(svg);
const ux = [0, 120, 240, 360, 480, 600];
const uy = [0, 180, 360, 540, 720, 900];

function unit(px, lines) {
  for (let k = 0; k < lines.length - 1; k++) {
    if (px >= lines[k] - 1 && px <= lines[k + 1] + 1) {
      return k + (px - lines[k]) / (lines[k + 1] - lines[k]);
    }
  }
  return null;
}

console.log('vertical lines (x px, y-span, x in units):');
for (const [x, span] of [...o.vx].sort((a, b) => a[0] - b[0])) {
  console.log(` x=${x} units=${unit(x, ux)} span y=${span[0]}..${span[1]} uy=${unit(span[0], uy)}..${unit(span[1], uy)}`);
}
console.log('horizontal lines (y px, x-span, y in units):');
for (const [y, span] of [...o.hy].sort((a, b) => a[0] - b[0])) {
  console.log(` y=${y} units=${unit(y, uy)} span x=${span[0]}..${span[1]} ux=${unit(span[0], ux)}..${unit(span[1], ux)}`);
}
console.log('arcs:');
for (const a of o.arcs) {
  console.log(` corner=(${a.corner.x},${a.corner.y}) u=(${unit(a.corner.x, ux)},${unit(a.corner.y, uy)}) r=${a.rx},${a.ry}`);
}
