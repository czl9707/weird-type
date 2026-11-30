const rb = require('../lib/rebuild');

const base = require('../extract/spec.json').chars['M'];

function mk(o) {
  return {
    adds: [
      base.adds[0], base.adds[1], base.adds[2], base.adds[3],
      o.b4, base.adds[5],
    ],
    subs: base.subs,
  };
}

const variants = {
  y0only: mk({ b4: { rect: { x0: 0.5, x1: 4.5, y0: 2, y1: 3.5 }, corners: {} } }),
  y1only: mk({ b4: { rect: { x0: 0.5, x1: 4.5, y0: 1.5, y1: 4 }, corners: {} } }),
  x0only: mk({ b4: { rect: { x0: 1, x1: 4.5, y0: 1.5, y1: 3.5 }, corners: {} } }),
  x1only: mk({ b4: { rect: { x0: 0.5, x1: 4, y0: 1.5, y1: 3.5 }, corners: {} } }),
};

(async () => {
  for (const [name, spec] of Object.entries(variants)) {
    const r = await rb.verify('M', spec);
    console.log(name, JSON.stringify({
      iou: r.iou, strictMissing: r.strictMissing.length, strictExtra: r.strictExtra.length,
      lingering: r.lingering, ok: r.ok,
    }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
