const fs = require('fs');
const { renderSvg } = require('../lib/render');
const { rasterize } = require('../lib/raster');
const lib = require('../lib/charlib');

const spec = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
const base = spec.chars.R;
const v2 = {
  adds: [
    base.adds[0],
    { rect: { x0: 1, x1: 5, y0: 0, y1: 3 }, corners: { tr: 'L', br: 'L' } },
    base.adds[2],
    { rect: { x0: 1, x1: 4, y0: 2, y1: 5 }, corners: {} },
  ],
  subs: base.subs,
};

(async () => {
  const g = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8')).grids['uniform-grid'];
  const a = await rasterize(renderSvg(base, g.x, g.y));
  const b = await rasterize(renderSvg(v2, g.x, g.y));
  const orig = await rasterize(lib.originalSvg('R', 'uniform'));
  const names = ['BASE', 'V2', 'ORIG'];
  const masks = [a, b, orig];
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      const cells = [];
      for (let k = 0; k < a.length; k++) {
        const x = masks[i][k] / 255 >= 0.55, y = masks[j][k] / 255 >= 0.55;
        if (x !== y) cells.push([k % 40, Math.floor(k / 40), masks[i][k], masks[j][k]]);
      }
      console.log(names[i], 'vs', names[j], 'differing cells:', cells.length, JSON.stringify(cells.slice(0, 20)));
    }
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
