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
  const A = await lib.maskOf(renderSvg(spec.chars.F, g.x, g.y, 'pd1'));
  const B = await lib.maskOf(renderSvg(cand, g.x, g.y, 'pd2'));
  const onlyBase = [], onlyCand = [];
  for (let i = 0; i < A.length; i++) {
    const a = A[i] < 128, b = B[i] < 128;
    if (a && !b) onlyBase.push([i % 600, (i / 600) | 0]);
    if (!a && b) onlyCand.push([i % 600, (i / 600) | 0]);
  }
  const summarize = (px) => {
    const xs = px.map(p => p[0]), ys = px.map(p => p[1]);
    return { n: px.length, xmin: Math.min(...xs), xmax: Math.max(...xs), ymin: Math.min(...ys), ymax: Math.max(...ys) };
  };
  console.log('only baseline (candidate lost):', summarize(onlyBase), JSON.stringify(onlyBase.slice(0, 8)), '...', JSON.stringify(onlyBase.slice(-8)));
  console.log('only candidate (candidate gained):', summarize(onlyCand), JSON.stringify(onlyCand.slice(0, 8)), '...', JSON.stringify(onlyCand.slice(-8)));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
