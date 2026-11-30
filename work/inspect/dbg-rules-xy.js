const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const g = document.querySelector('.PlayProto .PlayGlyphs');
    const gb = g.getBoundingClientRect();
    const cols = getComputedStyle(g).gridTemplateColumns.split(' ').map(Number);
    const rows = getComputedStyle(g).gridTemplateRows.split(' ').map(Number);
    const vs = [...document.querySelectorAll('.PlayProto i.RuleV')].map(r => r.getBoundingClientRect().x);
    const hs = [...document.querySelectorAll('.PlayProto i.RuleH')].map(r => r.getBoundingClientRect().y);
    const xOf = t => cols.slice(0, t - 1).reduce((a, b) => a + b, gb.x);
    const yOf = t => rows.slice(0, t - 1).reduce((a, b) => a + b, gb.y);
    return {
      grid: [gb.x, gb.y],
      vExpect: [2,3,4,5,6,7,8,9,10,11].map(xOf).map(v => Math.round(v*10)/10),
      vActual: vs.map(v => Math.round(v*10)/10),
      hExpect: [2,3,4,5,6,7,8,9,10,11].map(yOf).map(v => Math.round(v*10)/10),
      hActual: hs.map(v => Math.round(v*10)/10),
    };
  });
  console.log(JSON.stringify(d, null, 1));
  await browser.close();
})();
