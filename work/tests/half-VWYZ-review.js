'use strict';
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');

const SPECS = {
  V: { adds: [
    { corners: { bl: 'L', tl: 'S', tr: 'S' }, rect: { x0: 0, x1: 2, y0: 0, y1: 4 } },
    { corners: { br: 'L', tl: 'S', tr: 'S' }, rect: { x0: 3, x1: 5, y0: 0, y1: 4 } },
    { corners: { bl: 'L', br: 'L' }, rect: { x0: 1, x1: 4, y0: 2, y1: 5 } }],
    subs: [{ corners: { bl: 'S', br: 'S' }, rect: { x0: 2, x1: 3, y0: 0, y1: 3 } }] },
  W: { adds: [
    { corners: { tl: 'S', tr: 'S' }, rect: { x0: 0, x1: 1, y0: 0, y1: 3 } },
    { corners: { tl: 'S', tr: 'S' }, rect: { x0: 2, x1: 3, y0: 1, y1: 3 } },
    { corners: { tl: 'S', tr: 'S' }, rect: { x0: 4, x1: 5, y0: 0, y1: 3 } },
    { corners: { bl: 'L', br: 'L' }, rect: { x0: 0, x1: 2.5, y0: 2, y1: 5 } },
    { corners: { bl: 'L', br: 'L' }, rect: { x0: 2.5, x1: 5, y0: 2, y1: 5 } }],
    subs: [
      { corners: { bl: 'S', br: 'S' }, rect: { x0: 1, x1: 2, y0: 0, y1: 3 } },
      { corners: { bl: 'S', br: 'S' }, rect: { x0: 3, x1: 4, y0: 0, y1: 3 } }] },
  Y: { adds: [
    { corners: { tl: 'S', tr: 'L', bl: 'L' }, rect: { x0: 0, x1: 2, y0: 0, y1: 3 } },
    { corners: { tl: 'L', tr: 'S', br: 'L' }, rect: { x0: 3, x1: 5, y0: 0, y1: 3 } },
    { corners: {}, rect: { x0: 1, x1: 4, y0: 1, y1: 4 } },
    { corners: { bl: 'S', br: 'S' }, rect: { x0: 1.5, x1: 3.5, y0: 2, y1: 5 } }],
    subs: [
      { corners: { bl: 'S', br: 'S' }, rect: { x0: 2, x1: 3, y0: 0, y1: 2 } },
      { corners: { tr: 'S' }, rect: { x0: 0, x1: 1.5, y0: 3, y1: 5 } },
      { corners: { tl: 'S' }, rect: { x0: 3.5, x1: 5, y0: 3, y1: 5 } }] },
  Z: { adds: [
    { corners: { tl: 'S', tr: 'S' }, rect: { x0: 0, x1: 5, y0: 0, y1: 1 } },
    { corners: { tl: 'S', bl: 'S' }, rect: { x0: 0, x1: 2, y0: 0, y1: 2 } },
    { corners: { tr: 'S', br: 'L' }, rect: { x0: 2, x1: 5, y0: 0, y1: 3 } },
    { corners: { tl: 'L', bl: 'S' }, rect: { x0: 0, x1: 2, y0: 3, y1: 5 } },
    { corners: {}, rect: { x0: 1, x1: 4, y0: 2, y1: 4 } }],
    subs: [
      { corners: { tr: 'S', br: 'S' }, rect: { x0: 0, x1: 2, y0: 2, y1: 3 } },
      { corners: { tl: 'S', bl: 'S' }, rect: { x0: 3, x1: 5, y0: 3, y1: 4 } }] },
};

const ux = [0, 120, 240, 360, 480, 600], uy = [0, 180, 360, 540, 720, 900];
const uxu = v => Math.round((v / 120) * 8) / 8;
const uyu = v => Math.round((v / 180) * 8) / 8;

(async () => {
  for (const ch of ['V', 'W', 'Y', 'Z']) {
    const f = await rb.facts(ch);
    console.log('=== ' + ch + ' original ===');
    console.log('vx (vertical outline lines):');
    for (const [x, span] of [...f.vx].sort((a, b) => a[0] - b[0]))
      console.log('  x=' + x + 'px (' + uxu(x) + 'u) y ' + uyu(span[0]) + '..' + uyu(span[1]));
    console.log('hy (horizontal outline lines):');
    for (const [y, span] of [...f.hy].sort((a, b) => a[0] - b[0]))
      console.log('  y=' + y + 'px (' + uyu(y) + 'u) x ' + uxu(span[0]) + '..' + uxu(span[1]));
    console.log('arcs:');
    for (const a of f.arcs)
      console.log('  corner (' + uxu(a.corner.x) + ',' + uyu(a.corner.y) + ') r=' + Math.round(a.rx) + ' convex=' + a.convex);
    const v = await rb.verify(ch, SPECS[ch]);
    console.log(ch + ' incoming verify: iou=' + v.iou + ' strictMissing=' + v.strictMissing.length + ' strictExtra=' + v.strictExtra.length + ' lingering=' + v.lingering + ' badEdges=' + v.badEdges.length + ' joints=' + v.joints + ' ok=' + v.ok);
    if (v.strictMissing.length) console.log('  missing: ' + JSON.stringify(v.strictMissing.map(a => ({ c: [uxu(a.corner.x), uyu(a.corner.y)], r: Math.round(a.rx) }))));
    if (v.strictExtra.length) console.log('  extra: ' + JSON.stringify(v.strictExtra.map(b => ({ c: [uxu(b.x), uyu(b.y)], r: Math.round(b.r) }))));
  }
})().catch(e => { console.error(e); process.exit(1); });
