const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const gb = g.getBoundingClientRect();
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').map(parseFloat);
    const rows = getComputedStyle(g).gridTemplateRows.split(' ').map(parseFloat);
    const vs = [...document.querySelectorAll('.PlayProto i.RuleV')].map(r => r.getBoundingClientRect().x);
    const hs = [...document.querySelectorAll('.PlayProto i.RuleH')].map(r => r.getBoundingClientRect().y);
    const xOf = t => cols.slice(0, t - 1).reduce((a, b) => a + b, gb.x);
    const yOf = t => rows.slice(0, t - 1).reduce((a, b) => a + b, gb.y);
    const vOk = vs.every((x, i) => Math.abs(x - xOf(i + 2)) < 0.5);
    const hOk = hs.every((y, i) => Math.abs(y - yOf(i + 2)) < 0.5);
    const fullV = Math.abs(document.querySelector('.PlayProto i.RuleV').getBoundingClientRect().height - gb.height) < 1;
    const fullH = Math.abs(document.querySelector('.PlayProto i.RuleH').getBoundingClientRect().width - gb.width) < 1;
    return { vOk, hOk, fullV, fullH };
  });
  console.log(JSON.stringify(d));
  await browser.close();
})();
