const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const current = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', bl: 'S' } },
    { rect: { x0: 3, x1: 5, y0: 0, y1: 5 }, corners: { tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3.5, y0: 0.5, y1: 2 }, corners: {} },
  ],
  subs: [{ rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tr: 'S' } }],
};

// Both .5 edges (x1=3.5, y0=0.5) are interior: x=3.5 edge is swallowed by the
// stem add (x 3..5), y=0.5 edge is swallowed by the top bar add (y 0..1).
const integerized = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', bl: 'S' } },
    { rect: { x0: 3, x1: 5, y0: 0, y1: 5 }, corners: { tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 2, x1: 3, y0: 0, y1: 2 }, corners: {} },
  ],
  subs: [{ rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tr: 'S' } }],
};

(async () => {
  const base = await rb.verify('7', current);
  console.log('base verify:', JSON.stringify(base));
  const cand = await rb.verify('7', integerized);
  console.log('cand verify:', JSON.stringify(cand));

  const basePix = await lib.pixelIou('7', 'uniform', current);
  const candPix = await lib.pixelIou('7', 'uniform', integerized);
  console.log('base pixelIou:', basePix, 'cand pixelIou:', candPix);

  const diff = await lib.compare('7', 'uniform', integerized);
  console.log('cand vs original diff:', JSON.stringify(diff.diff));
})().catch((e) => { console.error(e); process.exit(1); });
