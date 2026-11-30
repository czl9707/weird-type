// PROTOTYPE check: final Play section — presets, both density sliders, plate isolation.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:4325/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const setSlider = (k, v) => page.evaluate(([k, v]) => {
    const input = document.querySelector(`.PlayProto [data-k="${k}"]`);
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, [k, v]);

  const shoot = (name) => page.locator('.PlayProto').screenshot({ path: `inspect/play-final-${name}.png` });

  await shoot('default');

  // Left Bottom preset (col -100 fat left, row +100 fat bottom) + flat radii + bigger
  await page.click('[data-preset="lb"]');
  await setSlider('rs', 0);
  await setSlider('rl', 0);
  await setSlider('w', 90);
  await setSlider('h', 135);
  await shoot('lb-flat');

  // Right Top preset, stock radii
  await page.click('[data-preset="rt"]');
  await setSlider('rs', 30);
  await setSlider('rl', 100);
  await shoot('rt-stock');

  // text input round trip
  await setSlider('text', 'Grid 42 Go!');
  const n = await page.evaluate(() => document.querySelectorAll('.PlayProto .PlayText svg').length);
  console.log('glyph count for "Grid 42 Go!" (expect 8):', n);
  await shoot('text');

  // plate isolation: stock radii on plate after flat-radii play renders
  await setSlider('rs', 0); await setSlider('rl', 0);
  const plate = page.locator('.Plate');
  await plate.scrollIntoViewIfNeeded();
  const box = await plate.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3, { steps: 5 });
  await page.waitForTimeout(600);
  await plate.screenshot({ path: 'inspect/plate-after-final.png' });

  await browser.close();
  console.log('done');
})();
