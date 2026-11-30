const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const base = require('../extract/spec.json').chars['M'];

function mk(b4, subs) {
  return {
    adds: [
      base.adds[0], base.adds[1], base.adds[2], base.adds[3],
      b4, base.adds[5],
    ],
    subs: subs || base.subs,
  };
}

const b4int = { rect: { x0: 1, x1: 4, y0: 2, y1: 3 }, corners: {} };
const b4x5 = { rect: { x0: 1, x1: 5, y0: 2, y1: 3 }, corners: {} };

const s2a = [base.subs[0], base.subs[1], { rect: { x0: 1, x1: 4, y0: 4, y1: 5 }, corners: {} }];
const s2b = [base.subs[0], base.subs[1], { rect: { x0: 2, x1: 3, y0: 4, y1: 5 }, corners: {} }];
const s2c = [base.subs[0], base.subs[1], { rect: { x0: 2, x1: 4, y0: 4, y1: 5 }, corners: {} }];
const noS2 = [base.subs[0], base.subs[1]];

const candidates = {
  'b4int+s2a': mk(b4int, s2a),
  'b4int+s2b': mk(b4int, s2b),
  'b4int+s2c': mk(b4int, s2c),
  'b4int+noS2': mk(b4int, noS2),
  'b4x5+s2a': mk(b4x5, s2a),
};

(async () => {
  console.log('base pixelIou', await lib.pixelIou('M', 'uniform', base));
  for (const [name, spec] of Object.entries(candidates)) {
    const r = await rb.verify('M', spec);
    const pix = await lib.pixelIou('M', 'uniform', spec);
    console.log(name, JSON.stringify({
      iou: r.iou, strictMissing: r.strictMissing.length, strictExtra: r.strictExtra.length,
      lingering: r.lingering, badEdges: r.badEdges, ok: r.ok, pix,
    }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
