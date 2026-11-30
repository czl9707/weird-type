const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  for (const vw of [900, 640, 400]) {
    await page.setViewportSize({ width: vw, height: 1000 });
    await page.waitForTimeout(600);
    const d = await page.evaluate(() => {
      const g = document.querySelector('.PlayProto .PlayGlyphs');
      return {
        clientW: g.clientWidth,
        colsRaw: g.style.gridTemplateColumns,
        rowsFirst: g.style.gridTemplateRows.split(' ').slice(0, 4).join(' ') + ` ...(${g.style.gridTemplateRows.split(' ').length} tracks)`,
        ruleV: document.querySelectorAll('.PlayProto i.RuleV').length,
        ruleH: document.querySelectorAll('.PlayProto i.RuleH').length,
        docScrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
      };
    });
    console.log(vw, JSON.stringify(d));
  }
  await browser.close();
})();
