// Probe: Play section rebuilt as 36-glyph grid + sticky panel.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const info = await page.evaluate(() => {
    const cells = document.querySelectorAll('.PlayProto .PlayCell');
    const inked = [...document.querySelectorAll('.PlayProto .PlayCell .ink')].filter(p => p.getAttribute('d'));
    const hl = document.querySelector('.PlayProto .PlayCell .hairline');
    const panel = document.querySelector('.PlayProto .PlayPanel');
    const rail = document.querySelector('.PlayProto .PlayRail');
    const split = document.querySelector('.PlayProto .PlaySplit');
    const ps = getComputedStyle(panel);
    const rs = getComputedStyle(rail);
    return {
      cells: cells.length,
      inked: inked.length,
      hairlineD: hl ? hl.getAttribute('d').length : 0,
      sticky: ps.position,
      railBorder: rs.borderLeftWidth,
      railH: rail.getBoundingClientRect().height,
      splitH: split.getBoundingClientRect().height,
      panelTop: panel.getBoundingClientRect().top,
    };
  });
  console.log(JSON.stringify(info));
  await page.locator('.PlayProto').screenshot({ path: 'inspect/play-glyphgrid-top.png' });

  // density bias + flat radii, then scroll — panel should stick
  await page.evaluate(() => {
    const input = document.querySelector('.PlayProto [data-k="col"]');
    input.value = '-100';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const rl = document.querySelector('.PlayProto [data-k="rl"]');
    rl.value = '0';
    rl.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('.PlayProto').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  const scrolled = await page.evaluate(() => ({
    panelTop: document.querySelector('.PlayProto .PlayPanel').getBoundingClientRect().top,
    outCol: document.querySelector('.PlayProto [data-out="col"]').textContent,
    outRl: document.querySelector('.PlayProto [data-out="rl"]').textContent,
  }));
  console.log(JSON.stringify(scrolled));
  await page.locator('.PlayProto').screenshot({ path: 'inspect/play-glyphgrid-scrolled.png' });

  await browser.close();
  console.log('done');
})();
