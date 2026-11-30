'use strict';
// Merge reviewed V/W/Y/Z specs into extract/spec.json (replaces only these four
// chars), then rb.verify each merged char against the original glyphs.
const fs = require('fs');
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const SPEC_PATH = '/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json';

const spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));

spec.chars.V = { adds: [
  { corners: { bl: 'L', tl: 'S', tr: 'S' }, rect: { x0: 0, x1: 2, y0: 0, y1: 4 } },
  { corners: { br: 'L', tl: 'S', tr: 'S' }, rect: { x0: 3, x1: 5, y0: 0, y1: 4 } },
  { corners: { bl: 'L', br: 'L' }, rect: { x0: 1, x1: 4, y0: 2, y1: 5 } }],
  subs: [{ corners: { bl: 'S', br: 'S' }, rect: { x0: 2, x1: 3, y0: 0, y1: 3 } }] };

spec.chars.W = { adds: [
  { corners: { tl: 'S', tr: 'S' }, rect: { x0: 0, x1: 1, y0: 0, y1: 3 } },
  { corners: { tl: 'S', tr: 'S' }, rect: { x0: 2, x1: 3, y0: 1, y1: 3 } },
  { corners: { tl: 'S', tr: 'S' }, rect: { x0: 4, x1: 5, y0: 0, y1: 3 } },
  { corners: { bl: 'L', br: 'L' }, rect: { x0: 0, x1: 2.5, y0: 2, y1: 5 } },
  { corners: { bl: 'L', br: 'L' }, rect: { x0: 2.5, x1: 5, y0: 2, y1: 5 } }],
  subs: [
    { corners: { bl: 'S', br: 'S' }, rect: { x0: 1, x1: 2, y0: 0, y1: 3 } },
    { corners: { bl: 'S', br: 'S' }, rect: { x0: 3, x1: 4, y0: 0, y1: 3 } }] };

spec.chars.Y = { adds: [
  { corners: { tl: 'S', tr: 'L', bl: 'L' }, rect: { x0: 0, x1: 2, y0: 0, y1: 3 } },
  { corners: { tl: 'L', tr: 'S', br: 'L' }, rect: { x0: 3, x1: 5, y0: 0, y1: 3 } },
  { corners: {}, rect: { x0: 1, x1: 4, y0: 1, y1: 4 } },
  { corners: { bl: 'S', br: 'S' }, rect: { x0: 1.5, x1: 3.5, y0: 2, y1: 5 } }],
  subs: [
    { corners: { bl: 'S', br: 'S' }, rect: { x0: 2, x1: 3, y0: 0, y1: 2 } },
    { corners: { tr: 'S' }, rect: { x0: 0, x1: 1.5, y0: 3, y1: 5 } },
    { corners: { tl: 'S' }, rect: { x0: 3.5, x1: 5, y0: 3, y1: 5 } }] };

spec.chars.Z = { adds: [
  { corners: { tl: 'S', tr: 'S' }, rect: { x0: 0, x1: 5, y0: 0, y1: 1 } },
  { corners: { tl: 'S', bl: 'S' }, rect: { x0: 0, x1: 2, y0: 0, y1: 2 } },
  { corners: { tr: 'S', br: 'L' }, rect: { x0: 2, x1: 5, y0: 0, y1: 3 } },
  { corners: { tl: 'L', bl: 'S' }, rect: { x0: 0, x1: 2, y0: 3, y1: 5 } },
  { corners: {}, rect: { x0: 1, x1: 4, y0: 2, y1: 4 } },
  { corners: { tr: 'S', br: 'S', bl: 'S' }, rect: { x0: 0, x1: 5, y0: 4, y1: 5 } }],
  subs: [
    { corners: { tr: 'S', br: 'S' }, rect: { x0: 0, x1: 2, y0: 2, y1: 3 } },
    { corners: { tl: 'S', bl: 'S' }, rect: { x0: 3, x1: 5, y0: 3, y1: 4 } }] };

fs.writeFileSync(SPEC_PATH, JSON.stringify(spec, null, 2) + '\n');

(async () => {
  for (const ch of ['V', 'W', 'Y', 'Z']) {
    const v = await rb.verify(ch, spec.chars[ch]);
    console.log(JSON.stringify({ char: ch, iou: v.iou, ok: v.ok, strictMissing: v.strictMissing.length, strictExtra: v.strictExtra.length, lingering: v.lingering, badEdges: v.badEdges.length }));
  }
})().catch(e => { console.error(e); process.exit(1); });
