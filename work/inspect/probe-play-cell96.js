const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  for (const vw of [1440, 900, 500]) {
    await page.setViewportSize({ width: vw, height: 1000 });
    await page.waitForTimeout(500);
    const d = await page.evaluate(() => {
      const g = document.querySelector('.PlayProto .PlayGlyphs');
      const rail = document.querySelector('.PlayProto .PlayRail');
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').map(parseFloat);
      return {
        cell: cols[0],
        cols: cols.filter(w => w > 20).length,
        gapToPanel: Math.round((rail.getBoundingClientRect().left - g.getBoundingClientRect().right) * 10) / 10,
        panelW: Math.round(rail.getBoundingClientRect().width),
      };
    });
    console.log(vw, JSON.stringify(d));
  }
  await browser.close();
})();
