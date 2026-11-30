// PROTOTYPE check: renderSvg with the density -100 boundaries, flat radii.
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

const ux = progression(-100, 600);
const uy = progression(-100, 900);
console.log('ux', ux.map(v => Math.round(v)));
console.log('uy', uy.map(v => Math.round(v)));

RADII.S = 0; RADII.L = 0;
const svg = renderSvg(spec.chars.T, ux, uy);
RADII.S = 30; RADII.L = 100;
const d = svg.match(/ d="([^"]+)"/)[1];
console.log('T path:', d.slice(0, 400));

// stock comparison
const d0 = renderSvg(spec.chars.T, [0,120,240,360,480,600], [0,180,360,540,720,900]).match(/ d="([^"]+)"/)[1];
console.log('stock T path head:', d0.slice(0, 200));
