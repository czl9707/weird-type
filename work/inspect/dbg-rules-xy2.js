const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const gb = g.getBoundingClientRect();
    return {
      cols: getComputedStyle(g).gridTemplateColumns,
      rows: getComputedStyle(g).gridTemplateRows,
      box: [gb.x, gb.y, gb.width, gb.height],
      preview: document.querySelector('.PlayProto .PlayPreview').getBoundingClientRect().width,
      cell1: (() => { const r = document.querySelector('.PlayProto .PlayCell').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })(),
      ruleVcols: [...document.querySelectorAll('.PlayProto i.RuleV')].map(r => r.getAttribute('style')),
    };
  });
  console.log(JSON.stringify(d, null, 1));
  await browser.close();
})();
