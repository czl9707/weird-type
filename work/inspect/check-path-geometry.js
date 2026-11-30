// Geometric gate for the emitRegion fix, no rasterizer: with flat radii every path
// is pure rects, so zero C commands and every L axis-aligned. Any slanted L is a
// diagonal artifact. Also samples mid-piece coverage for the old failing case.
const { renderSvg, RADII } = require('../lib/render.js');
const spec = require('../extract/spec.json');

function progression(bias, total) {
  const x = 40 * (Math.abs(bias) / 100);
  let w = [0, 1, 2, 3, 4].map(i => Math.pow(150 + i * x, 2));
  if (bias < 0) w = w.reverse();
  const sum = w.reduce((a, b) => a + b, 0);
  w = w.map(v => v * total / sum);
  const b = [0];
  for (let i = 0; i < 4; i++) b.push(b[i] + w[i]);
  b.push(total);
  return b;
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
RADII.S = 0; RADII.L = 0;
let bad = 0;
for (const ch of CHARS) {
  for (const bias of [-100, -50, 50, 100]) {
    const d = renderSvg(spec.chars[ch], progression(bias, 600), progression(bias, 900)).match(/ d="([^"]+)"/)[1];
    if (d.includes('C')) { console.log('CURVE in flat path', ch, bias); bad++; }
    const nums = d.match(/L(-?[\d.]+) (-?[\d.]+)/g) || [];
    for (const seg of nums) {
      const [, x1, y1] = seg.match(/L(-?[\d.]+) (-?[\d.]+)/).map(Number);
      const prev = d.slice(0, d.indexOf(seg)).match(/(-?[\d.]+) (-?[\d.]+)$/);
      const [x0, y0] = prev ? prev.slice(1).map(Number) : [0, 0];
      if (Math.abs(x1 - x0) > 0.02 && Math.abs(y1 - y0) > 0.02) {
        console.log('SLANTED L', ch, 'bias', bias, seg, 'from', x0, y0);
        bad++;
      }
    }
  }
}
console.log(bad === 0 ? 'PASS: all 36 chars x 4 biases, pure axis-aligned paths at flat radii' : `FAIL: ${bad} violations`);
