// Gate-style check for the emitRegion fix: render chars across density biases with
// flat radii and compare the raster against the analytic union-of-rects mask.
const { renderSvg, RADII } = require('../lib/render.js');
const spec = require('../extract/spec.json');
const { maskOf } = require('../lib/charlib.js');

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

function analyticMask(charSpec, ux, uy) {
  const W = 300, H = 450; // half-res to keep it cheap; artifacts are huge, not subpixel
  const X = u => ux[Math.min(ux.length - 1, Math.floor(u))] + (u - Math.floor(u)) * (ux[Math.min(ux.length - 1, Math.floor(u) + 1)] - ux[Math.floor(u)]);
  const Y = u => uy[Math.min(uy.length - 1, Math.floor(u))] + (u - Math.floor(u)) * (uy[Math.min(uy.length - 1, Math.floor(u) + 1)] - uy[Math.floor(u)]);
  const m = new Uint8Array(W * H);
  const paint = (r, v) => {
    const x0 = Math.round(X(r.x0) * W / 600), x1 = Math.round(X(r.x1) * W / 600);
    const y0 = Math.round(Y(r.y0) * H / 900), y1 = Math.round(Y(r.y1) * H / 900);
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) m[y * W + x] = v;
  };
  for (const s of charSpec.adds) paint(s.rect, 1);
  for (const s of charSpec.subs || []) paint(s.rect, 0);
  return m;
}

function iou(a, b) {
  let inter = 0, un = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] && b[i]) inter++;
    if (a[i] || b[i]) un++;
  }
  return un ? inter / un : 1;
}

RADII.S = 0; RADII.L = 0;
let worst = 1, worstAt = '';
for (const ch of 'THISOBESYPGQ14') {
  for (const bias of [-100, -75, -50, 50, 75, 100]) {
    const ux = progression(bias, 600), uy = progression(bias, 900);
    const svg = renderSvg(spec.chars[ch], ux, uy);
    const got = maskOf(svg, 300, 450);
    const want = analyticMask(spec.chars[ch], ux, uy);
    const v = iou(got, want);
    if (v < worst) { worst = v; worstAt = `${ch} bias ${bias}`; }
    if (v < 0.995) console.log('FAIL', ch, 'bias', bias, 'iou', v.toFixed(4));
  }
}
console.log('worst iou', worst.toFixed(4), 'at', worstAt);
