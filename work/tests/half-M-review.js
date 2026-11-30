const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const base = require('../extract/spec.json').chars['M'];

const v1 = {
  adds: [
    base.adds[0],
    base.adds[1],
    base.adds[2],
    { rect: { x0: 2.5, x1: 5, y0: 0, y1: 2 }, corners: { tl: 'L', tr: 'S' } },
    base.adds[4],
    base.adds[5],
  ],
  subs: base.subs,
};

const v2 = {
  adds: [
    base.adds[0],
    base.adds[1],
    base.adds[2],
    base.adds[3],
    { rect: { x0: 1, x1: 4, y0: 2, y1: 4 }, corners: {} },
    base.adds[5],
  ],
  subs: base.subs,
};

const v3 = {
  adds: base.adds,
  subs: [base.subs[0], base.subs[1]],
};

const all = {
  adds: [
    base.adds[0],
    base.adds[1],
    base.adds[2],
    v1.adds[3],
    v2.adds[4],
    base.adds[5],
  ],
  subs: v3.subs,
};

(async () => {
  for (const [name, spec] of [['base', base], ['v1', v1], ['v2', v2], ['v3', v3], ['all', all]]) {
    const r = await rb.verify('M', spec);
    console.log(name, 'verify', JSON.stringify({
      iou: r.iou, strictMissing: r.strictMissing.length, strictExtra: r.strictExtra.length,
      lingering: r.lingering, badEdges: r.badEdges, ok: r.ok,
    }));
    const pix = await lib.pixelIou('M', 'uniform', spec);
    console.log(name, 'pixelIou', pix);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
