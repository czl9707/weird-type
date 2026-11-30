const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const gb = g.getBoundingClientRect();
    const rows = getComputedStyle(g).gridTemplateRows.split(' ').map(parseFloat);
    const yOf = t => rows.slice(0, t - 1).reduce((a, b) => a + b, gb.y);
    return {
      gridY: gb.y, gridH: gb.height,
      ruleH: [...document.querySelectorAll('.PlayProto i.RuleH')].map(r => {
        const b = r.getBoundingClientRect();
        return { y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, style: r.getAttribute('style') };
      }),
      expected: rows.slice(1).reduce(() => 0) || Array.from({ length: 10 }, (_, k) => Math.round(yOf(k + 2) * 10) / 10),
    };
  });
  console.log(JSON.stringify(d, null, 1));
  await browser.close();
})();
