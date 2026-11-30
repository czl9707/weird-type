// Probe: e2e gap rules + hairline toggle + sticky offset under header.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const info = await page.evaluate(() => {
    const rules = document.querySelectorAll('.PlayProto i.RuleV, .PlayProto i.RuleH');
    const glyphBox = document.querySelector('.PlayProto .PlayGlyphs').getBoundingClientRect();
    const firstV = document.querySelector('.PlayProto i.RuleV').getBoundingClientRect();
    const firstH = document.querySelector('.PlayProto i.RuleH').getBoundingClientRect();
    const inked = [...document.querySelectorAll('.PlayProto .PlayCell .ink')].filter(p => p.getAttribute('d')).length;
    const panel = document.querySelector('.PlayProto .PlayPanel');
    return {
      rules: rules.length,
      ruleVfull: Math.abs(firstV.height - glyphBox.height) < 2,
      ruleHfull: Math.abs(firstH.width - glyphBox.width) < 2,
      inked,
      panelTopVar: getComputedStyle(panel).top,
    };
  });
  console.log(JSON.stringify(info));

  // toggle hairline off — inner lines gone, surrounding rules stay
  await page.click('.PlayProto [data-k="hl"]');
  const toggled = await page.evaluate(() => {
    const hl = document.querySelector('.PlayProto .PlayCell .hairline');
    const ruleV = document.querySelector('.PlayProto i.RuleV');
    return { hairlineDisplay: getComputedStyle(hl).display, ruleVisible: getComputedStyle(ruleV).borderLeftWidth };
  });
  console.log(JSON.stringify(toggled));
  await page.locator('.PlayProto .PlayPreview').screenshot({ path: 'inspect/play-grid2-nohairline.png' });
  await page.click('.PlayProto [data-k="hl"]');

  // sticky offset: scroll so section scrolls under header; panel top should sit at header height
  await page.mouse.wheel(0, 1200);
  await page.waitForTimeout(300);
  const sticky = await page.evaluate(() => ({
    panelTop: document.querySelector('.PlayProto .PlayPanel').getBoundingClientRect().top,
    headerH: getComputedStyle(document.documentElement).getPropertyValue('--size-header-height'),
  }));
  console.log(JSON.stringify(sticky));

  await browser.close();
  console.log('done');
})();
