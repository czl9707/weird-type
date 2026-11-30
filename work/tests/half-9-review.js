const rb = require('../lib/rebuild');

const base = require('../extract/spec.json').chars['9'];

// Only change vs spec.json: block4 x1 3.5 -> 4. The 3.5 right edge was interior
// (swallowed by block2's overlap); 630px stays as block4 top: it feeds sub1's
// bl/br S fillet remainders, and no legal integer preserves the render.
const cand = {
  adds: [
    base.adds[0],
    base.adds[1],
    base.adds[2],
    { rect: { x0: 2, x1: 4, y0: 3.5, y1: 5 }, corners: {} },
  ],
  subs: base.subs,
};

(async () => {
  for (const [name, spec] of [['base', base], ['cand', cand]]) {
    const v = await rb.verify('9', spec);
    console.log(name, JSON.stringify({
      iou: v.iou, strictMissing: v.strictMissing.length, strictExtra: v.strictExtra.length,
      lingering: v.lingering, badEdges: v.badEdges, joints: v.joints, ok: v.ok,
    }));
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
