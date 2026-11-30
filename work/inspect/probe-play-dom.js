// PROTOTYPE probe: dump live DOM facts for the Play section.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto('http://localhost:4325/?variant=A', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const facts = await page.evaluate(() => {
    const proto = document.querySelector('.PlayProto');
    const head = proto.querySelector('.PlayHead');
    const headCS = getComputedStyle(head);
    const outs = [...proto.querySelectorAll('output')].map(o => `${o.dataset.out}=${o.textContent}`);
    const label = proto.querySelector('.PlaySwitchLabel');
    const active = proto.querySelector('.PlayVar.active');
    const svgs = proto.querySelectorAll('.PlayText svg');
    const first = proto.querySelector('.PlayText svg');
    const rect = proto.getBoundingClientRect();
    return {
      headText: head.textContent,
      headFont: headCS.fontSize,
      outs,
      switchLabel: label && label.textContent,
      activeVariant: active && active.dataset.variant,
      svgCount: svgs.length,
      firstSvgBox: first && JSON.stringify(first.getBoundingClientRect()),
      protoBox: JSON.stringify({ top: rect.top + window.scrollY, h: rect.height }),
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });
  console.log(JSON.stringify(facts, null, 2));

  await page.screenshot({ path: 'inspect/play-fullpage.png', fullPage: true });
  await browser.close();
})();
