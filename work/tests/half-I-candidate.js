const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');

const cand = {
  adds: [
    { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 0, x1: 5, y0: 4, y1: 5 }, corners: { tl: 'S', tr: 'S', br: 'S', bl: 'S' } },
    { rect: { x0: 1, x1: 4, y0: 1, y1: 4 }, corners: {} }
  ],
  subs: [
    { rect: { x0: 1, x1: 2, y0: 1, y1: 4 }, corners: { tr: 'S', br: 'S' } },
    { rect: { x0: 3, x1: 4, y0: 1, y1: 4 }, corners: { tl: 'S', bl: 'S' } }
  ]
};

(async () => {
  console.log('CAND verify:', JSON.stringify(await rb.verify('I', cand)));
  console.log('CAND pixelIou:', await lib.pixelIou('I', 'uniform', cand));
})();
