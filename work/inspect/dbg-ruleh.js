const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const gb = g.getBoundingClientRect();
    const hs = [...document.querySelectorAll('.PlayProto i.RuleH')].map(r => r.getBoundingClientRect());
    const vs = [...document.querySelectorAll('.PlayProto i.RuleV')].map(r => r.getBoundingClientRect());
    return { gridW: gb.width, gridH: gb.height,
      h: hs.map(r => [r.width, r.height]), v: vs.map(r => [r.width, r.height]) };
  });
  console.log(JSON.stringify(d));
  await browser.close();
})();
