'use strict';
const lib = require('../lib/charlib');
const { renderSvg } = require('../lib/render');
const spec = require('../extract/spec.json');

const cand = {
  adds: [
    { rect: { x0: 0, x1: 2, y0: 0, y1: 5 }, corners: { tl: 'S', bl: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 4, y0: 2, y1: 3 }, corners: { tr: 'S', br: 'S' } },
  ],
  subs: [
    { rect: { x0: 2, x1: 5, y0: 1, y1: 2 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 5, y0: 3, y1: 5 }, corners: { tl: 'S' } },
  ],
};

(async () => {
  const g = lib.gridOf('uniform');
  const A = await lib.maskOf(renderSvg(spec.chars.F, g.x, g.y, 'fb'));
  const B = await lib.maskOf(renderSvg(cand, g.x, g.y, 'fc'));
  const orig = await lib.maskOf(lib.originalSvg('F', 'uniform'));
  console.log('render(B) vs original:', lib.cellIou(orig, B) ? '' : '');
  console.log('baseline(iou orig):', (await (async () => {
    let i2 = 0, u2 = 0;
    for (let i = 0; i < A.length; i++) { const a = A[i] < 128, b = orig[i] < 128; if (a && b) i2++; if (a || b) u2++; }
    return i2 / u2;
  })()));
  console.log('A=baseline, B=candidate. O = only baseline black, + = only candidate black');
  console.log(lib.diffMap(A, B));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
