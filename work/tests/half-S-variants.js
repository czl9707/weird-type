'use strict';
// S variants: (a) subs0.x0=2 only, (b) + nearest halves, (c) + integers.
// Also print C diff pixel samples.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const { renderSvg } = require('../lib/render');

const spec = lib.loadSpec();
const clone = c => JSON.parse(JSON.stringify(c));

(async () => {
  const g = lib.gridOf('uniform');
  const A = await lib.maskOf(renderSvg(spec.chars.C, g.x, g.y, 'd1'));
  const B0 = clone(spec.chars.C); B0.adds[0].rect.y1 = 2; B0.adds[1].rect.y0 = 3;
  const B = await lib.maskOf(renderSvg(B0, g.x, g.y, 'd2'));
  const W = 600, H = 900, px = (m, x, y) => m[y * W + x] < 128;
  const samples = [];
  for (let y = 0; y < H && samples.length < 25; y++) for (let x = 0; x < W; x++)
    if (px(A, x, y) !== px(B, x, y)) { samples.push([x, y, px(A, x, y) ? 'cur-black' : 'cur-white']); if (samples.length >= 25) break; }
  console.log('C diff samples:', samples.map(s => s[0] + ',' + s[1] + ':' + s[2]).join(' '));

  const mk = fn => { const s = clone(spec.chars.S); fn(s); return s; };
  const va = mk(s => { s.subs[0].rect.x0 = 2; });
  const vb = mk(s => { s.subs[0].rect.x0 = 2; s.adds[1].rect.y1 = 1.5; delete s.adds[1].corners.bl; s.adds[3].rect.y0 = 3.5; delete s.adds[3].corners.tr; });
  const vc = mk(s => { s.subs[0].rect.x0 = 2; s.adds[1].rect.y1 = 2; delete s.adds[1].corners.bl; delete s.adds[1].corners.br; s.adds[3].rect.y0 = 3; delete s.adds[3].corners.tr; });
  const vbKeepTok = mk(s => { s.subs[0].rect.x0 = 2; s.adds[1].rect.y1 = 1.5; s.adds[3].rect.y0 = 3.5; });
  for (const [name, s] of [['a x0=2', va], ['b x0=2+halves,tok-dropped', vb], ['b2 x0=2+halves,tok-kept', vbKeepTok], ['c x0=2+ints', vc]]) {
    const v = await rb.verify('S', s);
    console.log('S', name, 'iou=' + v.iou.toFixed(6), 'ok=' + v.ok, 'sm=' + v.strictMissing.length, 'se=' + v.strictExtra.length, 'ling=' + v.lingering, 'be=' + v.badEdges.length, JSON.stringify(v.badEdges));
  }
})().catch(e => { console.error(e); process.exit(1); });
