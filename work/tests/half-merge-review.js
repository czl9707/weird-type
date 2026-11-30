'use strict';
// Review remaining .5 edges in chars 9 and C against the true-snap rule.
// Evidence: original outline hy/vx lines (grid units) + variant verify/pixelIou.

const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const extract = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/extract');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');

const incoming = {
  '9': { adds: [
    { rect: { x0: 0, x1: 3, y0: 0, y1: 3 }, corners: { tl: 'L', bl: 'L', br: 'L' } },
    { rect: { x0: 3, x1: 5, y0: 0, y1: 5 }, corners: { tr: 'L', br: 'L' } },
    { rect: { x0: 0, x1: 2, y0: 3.5, y1: 5 }, corners: { tl: 'S', tr: 'S', bl: 'L' } },
    { rect: { x0: 2, x1: 4, y0: 3.5, y1: 5 }, corners: {} },
  ], subs: [
    { rect: { x0: 2, x1: 3, y0: 3, y1: 4 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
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
  A: { adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 3 }, corners: { tl: 'L', tr: 'L' } },
    { rect: { x0: 2, x1: 3, y0: 2, y1: 4 }, corners: {} },
    { rect: { x0: 0, x1: 2, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
    { rect: { x0: 3, x1: 5, y0: 3, y1: 5 }, corners: { bl: 'S', br: 'S' } },
  ], subs: [
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: { tl: 'S', tr: 'S' } },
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
};

// integer-only variants to test
const variants = {
  '9': {
    'block3->y0=3': { adds: [
      incoming['9'].adds[0], incoming['9'].adds[1], incoming['9'].adds[2],
      { rect: { x0: 2, x1: 3, y0: 3, y1: 5 }, corners: {} },
    ], subs: incoming['9'].subs },
    'block2->y0=3': { adds: incoming['9'].adds.map((b, i) => i === 2 ? { ...b, rect: { ...b.rect, y0: 3 } } : b), subs: incoming['9'].subs },
    'block2->y0=4': { adds: incoming['9'].adds.map((b, i) => i === 2 ? { ...b, rect: { ...b.rect, y0: 4 } } : b), subs: incoming['9'].subs },
  },
  C: {
    'band-top->y1=2': { adds: [
      { rect: { x0: 0, x1: 5, y0: 0, y1: 2 }, corners: { tl: 'L', tr: 'L' } },
      incoming.C.adds[1], incoming.C.adds[2], incoming.C.adds[3], incoming.C.adds[4],
    ], subs: incoming.C.subs },
    'band-bot->y0=3': { adds: [
      incoming.C.adds[0],
      { rect: { x0: 0, x1: 5, y0: 3, y1: 5 }, corners: { bl: 'L', br: 'L' } },
      incoming.C.adds[2], incoming.C.adds[3], incoming.C.adds[4],
    ], subs: incoming.C.subs },
    'both-integer': { adds: [
      { rect: { x0: 0, x1: 5, y0: 0, y1: 2 }, corners: { tl: 'L', tr: 'L' } },
      { rect: { x0: 0, x1: 5, y0: 3, y1: 5 }, corners: { bl: 'L', br: 'L' } },
      incoming.C.adds[2], incoming.C.adds[3], incoming.C.adds[4],
    ], subs: incoming.C.subs },
  },
};

function summary(v) {
  return { iou: v.iou, ok: v.ok, miss: v.strictMissing.length, extra: v.strictExtra.length,
    lingering: v.lingering, badEdges: v.badEdges };
}

(async () => {
  // original outline evidence: horizontal boundary lines in grid units
  for (const ch of ['9', 'C']) {
    const f = await rb.facts(ch);
    const uy = f.uy;
    const toU = px => {
      for (let k = 0; k < uy.length - 1; k++) {
        if (px >= uy[k] - 0.6 && px <= uy[k + 1] + 0.6) return k + (px - uy[k]) / (uy[k + 1] - uy[k]);
      }
      return null;
    };
    console.log(`--- ${ch} original hy lines (y in units, x-span in units)`);
    const rows = [...f.hy.entries()].map(([y, s]) => ({ y: toU(y), x0: null, x1: null })).filter(r => r.y !== null);
    for (const [y, s] of f.hy.entries()) {
      const u = toU(y);
      if (u === null) continue;
      console.log(`  y=${u.toFixed(2)} spanPx=[${s[0]},${s[1]}]`);
    }
    console.log(`--- ${ch} arcs`, JSON.stringify(f.arcs.map(a => ({
      c: [Math.round(a.corner.x), Math.round(a.corner.y)], rx: a.rx, convex: a.convex }))));
  }

  for (const ch of Object.keys(incoming)) {
    const v = await rb.verify(ch, incoming[ch]);
    const piou = await lib.pixelIou(ch, 'uniform', incoming[ch]);
    console.log(`=== ${ch} incoming`, JSON.stringify(summary(v)), 'pixelIou', JSON.stringify(piou));
    for (const [name, spec] of Object.entries(variants[ch] || {})) {
      const vv = await rb.verify(ch, spec);
      const p = await lib.pixelIou(ch, 'uniform', spec);
      console.log(`    variant ${name}`, JSON.stringify(summary(vv)), 'pixelIou', JSON.stringify(p));
    }
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
