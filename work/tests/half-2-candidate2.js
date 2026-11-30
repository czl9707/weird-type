const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');
const candidate = {
  adds: [
    { rect: { x0: 0, x1: 2, y0: 0, y1: 1.5 }, corners: { tl: 'L', bl: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 5, y0: 0, y1: 3 }, corners: { tr: 'L', br: 'L' } },
    { rect: { x0: 0, x1: 3, y0: 2, y1: 4 }, corners: { tl: 'L' } },
    { rect: { x0: 0, x1: 5, y0: 4, y1: 5 }, corners: { bl: 'S', tr: 'S', br: 'S' } },
  ],
  subs: [
    { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tl: 'S', tr: 'S', br: 'S' } },
    { rect: { x0: 2, x1: 5, y0: 3, y1: 4 }, corners: { tl: 'S', bl: 'S' } },
  ],
};
(async () => {
  const v = await rb.verify('2', candidate);
  console.log('VERIFY', JSON.stringify(v));
  const pi = await lib.pixelIou('2', 'uniform', candidate);
  console.log('PIXELOU', pi);
  const c = await lib.compare('2', 'uniform', candidate);
  console.log('missing', JSON.stringify(c.missing), 'extra', JSON.stringify(c.extra));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
