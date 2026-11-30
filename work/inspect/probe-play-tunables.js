// PROTOTYPE check: drive the sliders, screenshot before/after; confirm the plate
// keeps stock radii after the Play section mutates RADII mid-render.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/?variant=A', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const setSlider = async (k, value) => {
    await page.evaluate(([k, v]) => {
      const root = document.querySelector('.PlayVar.active');
      const input = root.querySelector(`[data-k="${k}"]`);
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, [k, value]);
  };

  // 1. left-dense + flat radii + bigger size
  await setSlider('density', -100);
  await setSlider('rs', 0);
  await setSlider('rl', 0);
  await setSlider('w', 90);
  await setSlider('h', 135);
  await page.locator('.PlayVar.active').screenshot({ path: 'inspect/play-tuned.png' });

  // 2. right-dense, stock radii back up
  await setSlider('density', 100);
  await setSlider('rs', 30);
  await setSlider('rl', 100);
  await page.locator('.PlayVar.active').screenshot({ path: 'inspect/play-tuned2.png' });

  // 3. plate unchanged: wiggle cursor over it, then screenshot plate
  const plate = page.locator('.Plate');
  await plate.scrollIntoViewIfNeeded();
  const box = await plate.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3, { steps: 5 });
  await page.waitForTimeout(600);
  await plate.screenshot({ path: 'inspect/plate-after-play.png' });

  // 4. text input round-trip
  await page.locator('.PlayProto').scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const root = document.querySelector('.PlayVar.active');
    const input = root.querySelector('[data-k="text"]');
    input.value = 'Grid 42 Go!';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  const n = await page.evaluate(() =>
    document.querySelectorAll('.PlayVar.active .PlayText svg').length);
  console.log('glyph count for "Grid 42 Go!" (expect 9):', n);
  await page.locator('.PlayVar.active .PlayPreview').screenshot({ path: 'inspect/play-text.png' });

  await browser.close();
  console.log('done');
})();
