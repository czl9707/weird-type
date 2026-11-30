// Probe: grid right edge touches panel rule at all widths; panel absorbs slack.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  for (const vw of [1440, 1200, 1000, 900, 700, 500]) {
    await page.setViewportSize({ width: vw, height: 1000 });
    await page.waitForTimeout(500);
    const d = await page.evaluate(() => {
      const g = document.querySelector('.PlayProto .PlayGlyphs');
      const rail = document.querySelector('.PlayProto .PlayRail');
      const split = document.querySelector('.PlayProto .PlaySplit');
      const gb = g.getBoundingClientRect();
      const rb = rail.getBoundingClientRect();
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').map(parseFloat);
      const trackSum = cols.reduce((a, b) => a + b, 0);
      return {
        cols: cols.filter(w => w > 20).length,
        gapToPanel: Math.round((rb.left - gb.right) * 10) / 10,
        gridLeftFlush: Math.round(gb.left - split.getBoundingClientRect().left),
        panelW: Math.round(rb.width),
        trackSumMatches: Math.abs(trackSum - gb.width) < 1,
      };
    });
    console.log(vw, JSON.stringify(d));
  }
  await browser.close();
})();
