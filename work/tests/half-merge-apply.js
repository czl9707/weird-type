'use strict';
// Merge reviewed char specs into extract/spec.json, replacing only spec.chars[ch].
const fs = require('fs');
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');

const SPEC = '/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json';
const spec = JSON.parse(fs.readFileSync(SPEC, 'utf8'));

const incoming = {
  A: { adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 3 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 2, x1: 3, y0: 2, y1: 4 }, corners: {} },
    { rect: { x0: 0, x1: 2, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 3, x1: 5, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
  ], subs: [
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: { tl: 'S', tr: 'S' } },
  ] },
  C: { adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1.5 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 0, x1: 5, y0: 3.5, y1: 5 }, corners: { bl: 'L', br: 'L' } },
    { rect: { x0: 0, x1: 2, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 4, x1: 5, y0: 1, y1: 2 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 4, x1: 5, y0: 3, y1: 4 }, corners: { tl: 'S', tr: 'S' } },
  ], subs: [
    { rect: { x0: 2, x1: 4, y0: 1, y1: 4 }, corners: { bl: 'S', br: 'S', tl: 'S', tr: 'S' } },
  ] },
  E: { adds: [
    { rect: { x0: 0, x1: 3, y0: 0, y1: 5 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 4, y0: 2, y1: 3 }, corners: { tr: 'S', br: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 4, y1: 5 }, corners: { tr: 'S', br: 'S', bl: 'S' } },
  ], subs: [
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 4 }, corners: { tl: 'S', bl: 'S' } },
  ] },
  F: { adds: [
    { rect: { x0: 0, x1: 2, y0: 0, y1: 5 }, corners: { bl: 'S', br: 'S', tl: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { br: 'S', tl: 'S', tr: 'S' } },
    { rect: { x0: 2, x1: 4, y0: 2, y1: 3 }, corners: { br: 'S', tr: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: {} },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} },
  ], subs: [
    { rect: { x0: 2, x1: 5, y0: 1, y1: 2 }, corners: { bl: 'S', tl: 'S' } },
    { rect: { x0: 2, x1: 5, y0: 3, y1: 5 }, corners: { tl: 'S' } },
  ] },
  H: { adds: [
    { rect: { x0: 0, x1: 2, y0: 0, y1: 5 }, corners: { bl: 'S', br: 'S', tl: 'S', tr: 'S' } },
    { rect: { x0: 1, x1: 4, y0: 1, y1: 4 }, corners: {} },
    { rect: { x0: 3, x1: 5, y0: 0, y1: 5 }, corners: { bl: 'S', br: 'S', tl: 'S', tr: 'S' } },
  ], subs: [
    { rect: { x0: 2, x1: 3, y0: 0, y1: 2 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: { tl: 'S', tr: 'S' } },
  ] },
  // block3 y0 3.5 -> 3: interior edge (swallowed by block1 overlap + sub0);
  // block2 y0 3.5 stays: true snap, original outline boundary at y=3.5
  '9': { adds: [
    { rect: { x0: 0, x1: 3, y0: 0, y1: 3 }, corners: { tl: 'L', bl: 'L', br: 'L' } },
    { rect: { x0: 3, x1: 5, y0: 0, y1: 5 }, corners: { tr: 'L', br: 'L' } },
    { rect: { x0: 0, x1: 2, y0: 3.5, y1: 5 }, corners: { tl: 'S', tr: 'S', bl: 'L' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} },
  ], subs: [
    { rect: { x0: 2, x1: 3, y0: 3, y1: 4 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
  ] },
};

const order = ['9', 'A', 'C', 'E', 'F', 'H'];
for (const ch of order) spec.chars[ch] = incoming[ch];
fs.writeFileSync(SPEC, JSON.stringify(spec, null, 1) + '\n');
console.log('merged', order.join(','));

(async () => {
  const merged = JSON.parse(fs.readFileSync(SPEC, 'utf8')).chars;
  for (const ch of order) {
    const v = await rb.verify(ch, merged[ch]);
    const p = await lib.pixelIou(ch, 'uniform', merged[ch]);
    console.log(JSON.stringify({ char: ch, iou: v.iou, pixelIou: p.iou ?? p, ok: v.ok,
      miss: v.strictMissing.length, extra: v.strictExtra.length, lingering: v.lingering,
      badEdges: v.badEdges }));
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
