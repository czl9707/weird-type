'use strict';

// Rasterize an SVG document to a 15px-quantum occupancy mask via headless Chromium.
// Usage (module): const { rasterize } = require('./raster');
//   rasterize(svgString) -> Promise<Uint8Array> length 40*60, row-major, 1 if filled.

const { chromium } = require('playwright');

let browser = null;
async function getBrowser() {
  if (!browser) browser = await chromium.launch({ channel: 'chrome' });
  return browser;
}

const PAGE_HTML = `<!doctype html><body><canvas id="c" width="600" height="900"></canvas></body>`;

async function rasterize(svgString) {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setContent(PAGE_HTML);
    const mask = await page.evaluate((svg) => {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      return new Promise((resolve, reject) => {
        img.onload = () => {
          const ctx = document.getElementById('c').getContext('2d', { willReadFrequently: true });
          ctx.clearRect(0, 0, 600, 900);
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, 600, 900);
          ctx.drawImage(img, 0, 0, 600, 900);
          const data = ctx.getImageData(0, 0, 600, 900).data;
          const Q = 15, COLS = 40, ROWS = 60, CELL = Q * Q * 4;
          const mask = new Uint8Array(COLS * ROWS);
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              let black = 0;
              for (let dy = 0; dy < Q; dy++) {
                const rowOff = ((r * Q + dy) * 600 + c * Q) * 4;
                for (let dx = 0; dx < Q; dx++) {
                  if (data[rowOff + dx * 4] < 128) black++;
                }
              }
              mask[r * COLS + c] = Math.round((black / (Q * Q)) * 255);
            }
          }
          resolve(Array.from(mask));
        };
        img.onerror = (e) => reject(new Error('svg load failed: ' + e));
        img.src = url;
      });
    }, svgString);
    return mask;
  } finally {
    await page.close();
  }
}

module.exports = { rasterize };
