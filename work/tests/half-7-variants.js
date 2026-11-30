const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

const baseAdds = [
  { rect: { x0: 0, x1: 5, y0: 0, y1: 1 }, corners: { tl: 'S', tr: 'S', bl: 'S' } },
  { rect: { x0: 3, x1: 5, y0: 0, y1: 5 }, corners: { tr: 'S', br: 'S', bl: 'S' } },
];
const sub = { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: { tr: 'S' } };

const variants = {
  overlap_x4_y0: { rect: { x0: 2, x1: 4, y0: 0, y1: 2 }, corners: {} },
  overlap_x4_y1: { rect: { x0: 2, x1: 4, y0: 1, y1: 2 }, corners: {} },
  abut_x3_y1: { rect: { x0: 2, x1: 3, y0: 1, y1: 2 }, corners: {} },
};

(async () => {
  const cur = {
    adds: [...baseAdds, { rect: { x0: 2, x1: 3.5, y0: 0.5, y1: 2 }, corners: {} }],
    subs: [sub],
  };
  const basePix = await lib.pixelIou('7', 'uniform', cur);
  console.log('baseline pixelIou:', basePix);

  for (const [name, a3] of Object.entries(variants)) {
    const spec = { adds: [...baseAdds, a3], subs: [sub] };
    const v = await rb.verify('7', spec);
    const pix = await lib.pixelIou('7', 'uniform', spec);
    console.log(name, '| ok:', v.ok, 'iou:', v.iou, 'strict:', v.strictMissing.length + '/' + v.strictExtra.length,
      'lingering:', v.lingering, 'joints:', v.joints, 'badEdges:', JSON.stringify(v.badEdges), '| pixelIou:', pix);
  }
})().catch((e) => { console.error(e); process.exit(1); });
