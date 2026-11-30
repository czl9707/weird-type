const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const base = require('../extract/spec.json').chars['M'];

const merged = {
  adds: [
    base.adds[0],
    base.adds[1],
    base.adds[2],
    { rect: { x0: 2.5, x1: 5, y0: 0, y1: 2 }, corners: { tl: 'L', tr: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 2, y1: 4 }, corners: { bl: 'S', br: 'S' } },
  ],
  subs: [base.subs[0], base.subs[1]],
};

const mergedKeepS2 = {
  adds: merged.adds,
  subs: base.subs,
};

(async () => {
  for (const [name, spec] of [['merged', merged], ['mergedKeepS2', mergedKeepS2]]) {
    const r = await rb.verify('M', spec);
    const pix = await lib.pixelIou('M', 'uniform', spec);
    console.log(name, JSON.stringify({
      iou: r.iou, strictMissing: r.strictMissing.length, strictExtra: r.strictExtra.length,
      lingering: r.lingering, badEdges: r.badEdges, joints: r.joints && r.joints.length, ok: r.ok, pix,
    }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
