// Probe: 2 rules per gap (plate pattern) + sticky under real header height.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const vs = [...document.querySelectorAll('.PlayProto i.RuleV')].map(r => r.getBoundingClientRect().x);
    const hs = [...document.querySelectorAll('.PlayProto i.RuleH')].map(r => r.getBoundingClientRect().y);
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').map(Number);
    // expected rule x = left edge of tracks 2..11 (cumulative)
    const xOf = t => cols.slice(0, t - 1).reduce((a, b) => a + b, g.getBoundingClientRect().x);
    const vOk = vs.every((x, i) => Math.abs(x - xOf(i + 2)) < 1.5);
    const rows = getComputedStyle(g).gridTemplateRows.split(' ').map(Number);
    const yOf = t => rows.slice(0, t - 1).reduce((a, b) => a + b, g.getBoundingClientRect().y);
    const hOk = hs.every((y, i) => Math.abs(y - yOf(i + 2)) < 1.5);
    const header = document.querySelector('header').getBoundingClientRect();
    const panel = document.querySelector('.PlayProto .PlayPanel');
    return {
      ruleV: vs.length, ruleH: hs.length, vOk, hOk,
      headerH: header.height, stickyTopCss: getComputedStyle(panel).top,
    };
  });
  console.log(JSON.stringify(d));

  await page.mouse.wheel(0, 1400);
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => ({
    panelTop: document.querySelector('.PlayProto .PlayPanel').getBoundingClientRect().top,
    headerBottom: document.querySelector('header').getBoundingClientRect().bottom,
  }));
  console.log(JSON.stringify(s));
  await page.locator('.PlayProto .PlayPreview').screenshot({ path: 'inspect/play-rules2.png' });

  await browser.close();
  console.log('done');
})();
