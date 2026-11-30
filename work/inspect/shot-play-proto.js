// PROTOTYPE check: screenshot each Play variant from the dev server.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));

  for (const v of ['A', 'B', 'C']) {
    await page.goto(`http://localhost:4325/?variant=${v}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    const sec = page.locator('.PlayProto');
    await sec.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await sec.screenshot({ path: `inspect/play-variant-${v}.png` });
  }
  await browser.close();
  console.log('done');
})();
