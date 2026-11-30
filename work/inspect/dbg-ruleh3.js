const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const cs = getComputedStyle(g);
    const cell = document.querySelector('.PlayProto .PlayCell');
    const cb = cell.getBoundingClientRect();
    const svg = cell.querySelector('svg').getBoundingClientRect();
    return {
      cols: cs.gridTemplateColumns,
      rows: cs.gridTemplateRows,
      cellStyle: cell.getAttribute('style'),
      cellRect: [cb.width, cb.height, cb.x, cb.y],
      svgRect: [svg.width, svg.height],
    };
  });
  console.log(JSON.stringify(d, null, 1));
  await browser.close();
})();
