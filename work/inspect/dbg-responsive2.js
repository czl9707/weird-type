const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const vw of [900, 640, 400, 340]) {
    const page = await browser.newPage({ viewport: { width: vw, height: 1000 } });
    page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
    await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    const d = await page.evaluate(() => {
      const g = document.querySelector('.PlayProto .PlayGlyphs');
      return {
        clientW: g.clientWidth,
        cols: g.style.gridTemplateColumns,
        rows: g.style.gridTemplateRows,
        ruleV: document.querySelectorAll('.PlayProto i.RuleV').length,
        ruleH: document.querySelectorAll('.PlayProto i.RuleH').length,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        overflowBy: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    console.log(vw, JSON.stringify(d));
    await page.close();
  }
  await browser.close();
})();
