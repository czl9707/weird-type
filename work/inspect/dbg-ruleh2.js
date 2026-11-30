const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const r = document.querySelector('.PlayProto i.RuleH');
    return {
      style: r.getAttribute('style'),
      gc: getComputedStyle(r).gridColumnStart + ' / ' + getComputedStyle(r).gridColumnEnd,
      gr: getComputedStyle(r).gridRowStart + ' / ' + getComputedStyle(r).gridRowEnd,
    };
  });
  console.log(JSON.stringify(d));
  await browser.close();
})();
