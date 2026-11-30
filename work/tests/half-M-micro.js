const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const base = require('../extract/spec.json').chars['M'];

function mk(b4) {
  return {
    adds: [
      base.adds[0], base.adds[1], base.adds[2],
      { rect: { x0: 2.5, x1: 5, y0: 0, y1: 2 }, corners: { tl: 'L', tr: 'S' } },
      b4, base.adds[5],
    ],
    subs: [base.subs[0], base.subs[1]],
  };
}

const variants = {
  x0_0: mk({ rect: { x0: 0, x1: 4, y0: 2, y1: 3 }, corners: {} }),
  y0_1: mk({ rect: { x0: 1, x1: 4, y0: 1, y1: 3 }, corners: {} }),
  x1_5: mk({ rect: { x0: 1, x1: 5, y0: 2, y1: 3 }, corners: {} }),
};

(async () => {
  for (const [name, spec] of Object.entries(variants)) {
    const r = await rb.verify('M', spec);
    const pix = await lib.pixelIou('M', 'uniform', spec);
    console.log(name, JSON.stringify({ ok: r.ok, iou: r.iou, pix }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
