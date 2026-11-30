'use strict';

// Build specimen sheet HTML: 36 glyphs on the uniform grid + A/B/C on all grids vs originals.

const fs = require('fs');
const { renderSvg } = require('./render');

const spec = JSON.parse(fs.readFileSync(__dirname + '/../extract/spec.json', 'utf8'));
const iou = JSON.parse(fs.readFileSync(__dirname + '/../extract/iou.json', 'utf8'));
const CHARS = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'; // export order: file i holds CHARS[i]
const fileOf = ch => (ch === 'A' ? 'Union.svg' : 'Union-' + CHARS.indexOf(ch) + '.svg');
const ROOT = '/home/zain_chen/kiyo-n-zane/obese-type/chars';

// inline <svg> strings: strip width/height so CSS sizes them
const inline = (svg, cls) => svg.replace('<svg ', `<svg class="${cls}" `);

const cells36 = CHARS.split('').map(ch => {
  const svg = renderSvg(spec.chars[ch], spec.grids['uniform-grid'].x, spec.grids['uniform-grid'].y, 'mask-u-' + ch);
  return { ch, svg: inline(svg, 'glyph') };
});

const abcRows = [];
for (const ch of ['A', 'B', 'C']) {
  const row = { ch, pairs: [] };
  for (const gridName of ['uniform-grid', 'right-top-grid', 'left-bottom-grid']) {
    const g = spec.grids[gridName];
    const rendered = renderSvg(spec.chars[ch], g.x, g.y, 'mask-' + gridName + '-' + ch);
    const original = fs.readFileSync(`${ROOT}/${gridName}/${fileOf(ch)}`, 'utf8');
    const score = iou.find(r => r.grid === gridName && r.char === ch);
    row.pairs.push({
      grid: gridName.replace('-grid', ''),
      rendered: inline(rendered, 'glyph'),
      original: inline(original, 'glyph'),
      iou: score ? score.iou : null,
    });
  }
  abcRows.push(row);
}

const gridsJs = JSON.stringify(spec.grids);

const html = `<!doctype html>
<meta name="claude:viewport-fit-sides" content="cover">
<title>Obese Type Specimen</title>
<style>
:root {
  --paper: #fcfcfa;
  --ink: #16161a;
  --line: #d8d8d2;
  --faint: #8a8a84;
  --good: #1c7c54;
  --mid: #b07d2b;
  --bad: #b04a3a;
  --chipbg: #efefea;
  color-scheme: light;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--paper);
  color: var(--ink);
  font-family: "IBM Plex Mono", ui-monospace, monospace;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  padding-block: 24px 48px;
}
header { max-width: 1060px; margin: 0 auto; }
h1 { font-size: 20px; letter-spacing: 0.04em; margin: 0 0 4px; }
.sub { color: var(--faint); font-size: 12px; margin: 0 0 20px; }
section { max-width: 1060px; margin: 0 auto 36px; }
h2 { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--faint); border-top: 1px solid var(--line); padding-top: 14px; }
.sheet {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 10px;
}
.cell { border: 1px solid var(--line); position: relative; }
.cell svg.glyph { display: block; width: 100%; height: auto; }
.cell .tag {
  position: absolute; top: 4px; left: 6px;
  font-size: 11px; color: var(--faint);
}
.cell.show-grid svg.gridlines { position: absolute; inset: 0; width: 100%; height: 100%; }
.cell svg.gridlines { display: none; }
.pairrow { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
.pair { border: 1px solid var(--line); flex: 1 1 240px; min-width: 0; }
.pair .head {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 11px; padding: 6px 8px; border-bottom: 1px solid var(--line);
}
.chip { padding: 1px 7px; border-radius: 999px; font-size: 10px; }
.chip.good { background: var(--good); color: #fff; }
.chip.mid { background: var(--mid); color: #fff; }
.chip.bad { background: var(--bad); color: #fff; }
.pair .imgs { position: relative; display: flex; }
.pair .imgs > div { flex: 1; min-width: 0; position: relative; }
.pair .imgs > div:first-child { border-right: 1px solid var(--line); }
.pair svg.glyph { display: block; width: 100%; height: auto; }
.pair .side {
  position: absolute; bottom: 4px; left: 6px; font-size: 10px; color: var(--faint);
}
.controls { display: flex; align-items: center; gap: 8px; font-size: 12px; margin-bottom: 10px; }
.controls label { display: flex; gap: 6px; align-items: center; cursor: pointer; }
.cell.show-grid { outline: 1px solid var(--mid); }
.cmp { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 6px; margin-bottom: 8px; }
@media (max-width: 700px) { .cmp { grid-template-columns: 1fr 1fr; } }
.cmp .glyph { width: 100%; height: auto; display: block; border: 1px solid var(--line); }
.cmp .lab { font-size: 10px; color: var(--faint); margin-top: 2px; }
</style>
<h1>Obese Type — Specimen</h1>
<p class="sub">36 glyphs, one definition each, rendered from the distilled spec. Second sheet: the same A/B/C definitions on all three grids, next to the Figma exports.</p>

<section>
<h2>Uniform grid · 120 × 180 cells</h2>
<div class="controls">
  <label><input type="checkbox" id="gridtoggle"> overlay grid lines</label>
</div>
<div class="sheet" id="sheet36"></div>
</section>

<section>
<h2>Same definition · three grids · render vs Figma export</h2>
<div id="abc"></div>
</section>

<script>
const GRIDS = ${gridsJs};
const cells = ${JSON.stringify(cells36)};
const abc = ${JSON.stringify(abcRows)};

const sheet = document.getElementById('sheet36');
for (const c of cells) {
  const d = document.createElement('div');
  d.className = 'cell';
  d.dataset.glyph = c.ch;
  d.innerHTML = c.svg + '<span class="tag">' + c.ch + '</span>';
  sheet.appendChild(d);
}

const abcEl = document.getElementById('abc');
for (const row of abc) {
  const h = document.createElement('h2');
  h.textContent = 'Char ' + row.ch;
  h.style.marginTop = '18px';
  abcEl.appendChild(h);
  const wrap = document.createElement('div');
  wrap.className = 'pairrow';
  for (const p of row.pairs) {
    const cls = p.iou >= 0.99 ? 'good' : p.iou >= 0.9 ? 'mid' : 'bad';
    const d = document.createElement('div');
    d.className = 'pair';
    d.innerHTML =
      '<div class="head"><span>' + p.grid + '</span><span class="chip ' + cls + '">IoU ' + (p.iou === null ? '—' : p.iou.toFixed(3)) + '</span></div>' +
      '<div class="imgs"><div>' + p.rendered + '<span class="side">rendered</span></div><div>' + p.original + '<span class="side">Figma</span></div></div>';
    wrap.appendChild(d);
  }
  abcEl.appendChild(wrap);
}

document.getElementById('gridtoggle').addEventListener('change', (e) => {
  const on = e.target.checked;
  for (const cell of document.querySelectorAll('#sheet36 .cell')) {
    cell.classList.toggle('show-grid', on);
    let gl = cell.querySelector('svg.gridlines');
    if (on && !gl) {
      gl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      gl.setAttribute('class', 'gridlines');
      gl.setAttribute('viewBox', '0 0 600 900');
      let s = '';
      for (const x of GRIDS['uniform-grid'].x) s += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="900" stroke="#b07d2b" stroke-width="2" opacity="0.55"/>';
      for (const y of GRIDS['uniform-grid'].y) s += '<line x1="0" y1="' + y + '" x2="600" y2="' + y + '" stroke="#b07d2b" stroke-width="2" opacity="0.55"/>';
      gl.innerHTML = s;
      cell.appendChild(gl);
    }
  }
});
</script>
`;

fs.writeFileSync(__dirname + '/../sheet.html', html);
console.log('sheet.html written,', (html.length / 1024).toFixed(0) + 'KB');
