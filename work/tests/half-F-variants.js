'use strict';
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const cand = {
  adds: [
    { rect: { x0: 0, x1: 2, y0: 0, y1: 5 }, corners: { tl: 'S', bl: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 4, y0: 2, y1: 3 }, corners: { tr: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: {} },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} },
  ],
  subs: [
    { rect: { x0: 2, x1: 5, y0: 1, y1: 2 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 5, y0: 3, y1: 5 }, corners: { tl: 'S' } },
  ],
};

(async () => {
  const base = await rb.verify('F', spec.chars.F);
  const c = await rb.verify('F', cand);
  console.log('baseline:', { iou: base.iou, sm: base.strictMissing.length, se: base.strictExtra.length, ling: base.lingering, bad: base.badEdges, ok: base.ok });
  console.log('candidate:', { iou: c.iou, sm: c.strictMissing.length, se: c.strictExtra.length, ling: c.lingering, bad: c.badEdges, ok: c.ok });
  const g = lib.gridOf('uniform');
  const A = await lib.maskOf((await import('../lib/render.js')).renderSvg(spec.chars.F, g.x, g.y, 'v1'));
  const B = await lib.maskOf((await import('../lib/render.js')).renderSvg(cand, g.x, g.y, 'v2'));
  const orig = await lib.maskOf(lib.originalSvg('F', 'uniform'));
  const stat = (P, Q) => {
    let ib = 0, ub = 0, ob = 0, oc = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i] < 128, q = Q[i] < 128;
      if (p && q) ib++; if (p || q) ub++;
      if (p && !q) ob++; if (!p && q) oc++;
    }
    return { iou: ib / ub, onlyFirst: ob, onlySecond: oc };
  };
  console.log('baseline vs orig:', stat(A, orig));
  console.log('candidate vs orig:', stat(B, orig));
  console.log('baseline vs candidate:', stat(A, B));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
