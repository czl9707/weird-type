// PROTOTYPE-ADJACENT: visual reference capture of paper.design/mono section "3 Play".
// Screenshots into work/inspect/ for eyeballing. Throwaway.
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('https://paper.design/mono', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);

  // find the "3 Play" heading and screenshot its section top + scrolled views
  const h = page.locator('h2', { hasText: 'Play' }).first();
  await h.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const out = (n) => path.join(__dirname, `mono-play-${n}.png`);
  await page.screenshot({ path: out('1') });

  for (let i = 2; i <= 5; i++) {
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(800);
    await page.screenshot({ path: out(String(i)) });
  }
  await browser.close();
  console.log('done');
})();
