'use strict';

// Ghost check at display scale: render char at 118px CSS width, DPR 3, and count
// mid-gray pixels (ghost hairlines) inside white regions, render vs figma.

const fs = require('fs');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const { renderSvg } = require('../lib/render');
const lib = require('../lib/charlib');

(async () => {
  const chars = process.argv.slice(2).length ? process.argv.slice(2) : ['S', '3', '1', '4', '7'];
  const spec = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
  const browser = await chromium.launch({ channel: 'chrome' });
  for (const ch of chars) {
    for (const [name, svg] of [
      ['render', renderSvg(spec.chars[ch], [0, 120, 240, 360, 480, 600], [0, 180, 360, 540, 720, 900], 'g-' + ch)],
      ['figma', lib.originalSvg(ch, 'uniform')],
    ]) {
      const page = await (await browser.newContext({ deviceScaleFactor: 3 })).newPage();
      await page.setContent(`<body style="margin:0;background:#fff">${svg.replace('<svg ', '<svg style="width:118px" ')}</body>`);
      const buf = await page.screenshot();
      const png = PNG.sync.read(buf);
      let ghost = 0, black = 0;
      for (let i = 0; i < png.width * png.height; i++) {
        const v = png.data[i * 4];
        if (v < 100) black++;
        else if (v <= 240 && v >= 100) ghost++; // mid gray = ghost hairline / AA
      }
      console.log(ch, name, 'ghost-gray px:', ghost, '(black', black + ')');
      await page.close();
    }
  }
  await browser.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
