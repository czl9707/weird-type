'use strict';

// Pixel-level IoU: original vs spec-rendered, per char, via headless Chrome canvases.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { renderSvg } = require('./render');

const ROOT = '/home/zain_chen/kiyo-n-zane/obese-type/chars';
const spec = JSON.parse(fs.readFileSync('/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json', 'utf8'));
const NAMES = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'; // export order: file i holds NAMES[i]
const fileOf = ch => (ch === 'A' ? 'Union.svg' : 'Union-' + NAMES.indexOf(ch) + '.svg');

async function maskOf(page, svgString) {
  const arr = await page.evaluate(async (svg) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    return new Promise((resolve, reject) => {
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 900;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 600, 900);
        ctx.drawImage(img, 0, 0, 600, 900);
        resolve(Array.from(ctx.getImageData(0, 0, 600, 900).data.filter((_, i) => i % 4 === 0)));
      };
      img.onerror = reject;
      img.src = url;
    });
  }, svgString);
  return arr;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  const rows = [];
  for (const [gridName, grid] of Object.entries(spec.grids)) {
    for (const ch of Object.keys(spec.chars)) {
      const origPath = path.join(ROOT, gridName, fileOf(ch));
      if (!fs.existsSync(origPath)) continue;
      const A = await maskOf(page, fs.readFileSync(origPath, 'utf8'));
      const B = await maskOf(page, renderSvg(spec.chars[ch], grid.x, grid.y));
      let inter = 0, union = 0;
      for (let i = 0; i < A.length; i++) {
        const a = A[i] < 128, b = B[i] < 128;
        if (a && b) inter++;
        if (a || b) union++;
      }
      const iou = union ? inter / union : 1;
      rows.push({ grid: gridName, char: ch, iou: Math.round(iou * 10000) / 10000 });
    }
  }
  await browser.close();
  fs.writeFileSync('/home/zain_chen/kiyo-n-zane/obese-type/work/extract/iou.json', JSON.stringify(rows, null, 1));
  const uniform = rows.filter(r => r.grid === 'uniform-grid').sort((a, b) => a.iou - b.iou);
  console.log('uniform IoU (worst 15):');
  for (const r of uniform.slice(0, 15)) console.log(`  ${r.char}: ${r.iou}`);
  console.log('uniform min: ' + uniform[0].iou + '  perfect(1.0): ' + uniform.filter(r => r.iou >= 0.9999).length + '/36');
  const mean = uniform.reduce((s, r) => s + r.iou, 0) / uniform.length;
  console.log('uniform mean: ' + (Math.round(mean * 10000) / 10000));
  for (const r of rows.filter(r => r.grid !== 'uniform-grid')) console.log(`${r.grid} ${r.char}: ${r.iou}`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
