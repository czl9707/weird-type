// Probe: responsive glyph grid — fixed cell size, column count follows width,
// 2 rules per gap, e2e, at several viewport widths.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const check = () => page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const gb = g.getBoundingClientRect();
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').map(parseFloat);
    const rows = getComputedStyle(g).gridTemplateRows.split(' ').map(parseFloat);
    const cellW = cols[0], gapW = cols[1];
    const vOk = [...document.querySelectorAll('.PlayProto i.RuleV')].every(r => {
      const b = r.getBoundingClientRect();
      return Math.abs(b.height - gb.height) < 1 && cols.some((_, t) => Math.abs(b.x - cols.slice(0, t).reduce((a, c) => a + c, gb.x)) < 0.5);
    });
    const hOk = [...document.querySelectorAll('.PlayProto i.RuleH')].every(r => {
      const b = r.getBoundingClientRect();
      return Math.abs(b.width - gb.width) < 1 && rows.some((_, t) => Math.abs(b.y - rows.slice(0, t).reduce((a, c) => a + c, gb.y)) < 0.5);
    });
    const nCols = cols.filter(w => Math.abs(w - cellW) < 0.5).length;
    return {
      cellW: Math.round(cellW), nCols, rows: rows.filter(h => h > 20).length,
      ruleV: document.querySelectorAll('.PlayProto i.RuleV').length,
      ruleH: document.querySelectorAll('.PlayProto i.RuleH').length,
      vOk, hOk,
      gridW: Math.round(gb.width), overflowX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

  for (const vw of [1440, 1200, 900, 640, 400]) {
    await page.setViewportSize({ width: vw, height: 1000 });
    await page.waitForTimeout(400);
    console.log(vw, JSON.stringify(await check()));
    if (vw === 640) await page.locator('.PlayProto .PlayPreview').screenshot({ path: 'inspect/play-responsive-640.png' });
  }

  await browser.close();
  console.log('done');
})();
