'use strict';
// Audit every .5 edge in spec.json: is the visible outline genuinely at that
// half-cell position (true-snap), or is the edge swallowed/structural?
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');
const { renderSvg } = require('../lib/render');

const spec = lib.loadSpec();
const CHARS = Object.keys(spec.chars);
const HALF = Object.keys(spec.chars).filter(ch => {
  const c = spec.chars[ch];
  return [...(c.adds || []), ...(c.subs || [])].some(b =>
    ['x0', 'x1', 'y0', 'y1'].some(k => !Number.isInteger(b.rect[k])));
});

function u2px(u, lines) {
  const k = Math.floor(u);
  return k === lines.length - 1 ? lines[k] : lines[k] + (u - k) * (lines[k + 1] - lines[k]);
}

async function main() {
  const report = [];
  for (const ch of HALF) {
    const cs = spec.chars[ch];
    const f = await rb.facts(ch);
    const g = lib.gridOf('uniform');
    const orig = await lib.maskOf(lib.originalSvg(ch, 'uniform'));
    const rend = await lib.maskOf(renderSvg(cs, g.x, g.y, 'audit-' + ch));
    const W = 600, H = 900;
    const px = (m, x, y) => m[Math.round(y) * W + Math.round(x)] < 128;

    for (const listName of ['adds', 'subs']) {
      (cs[listName] || []).forEach((s, si) => {
        const r = s.rect;
        for (const k of ['x0', 'x1', 'y0', 'y1']) {
          if (Number.isInteger(r[k])) continue;
          const vertical = k === 'x0' || k === 'x1';
          const E = u2px(r[k], vertical ? f.ux : f.uy);
          const a0 = vertical ? u2px(r.y0, f.uy) : u2px(r.x0, f.ux);
          const a1 = vertical ? u2px(r.y1, f.uy) : u2px(r.x1, f.ux);
          const w = vertical ? u2px(r.y1, f.uy) - u2px(r.y0, f.uy) : u2px(r.x1, f.ux) - u2px(r.x0, f.ux);
          const h = vertical ? u2px(r.x1, f.ux) - u2px(r.x0, f.ux) : u2px(r.y1, f.uy) - u2px(r.y0, f.uy);
          const cw = vertical ? h : w, chh = vertical ? w : h;
          const c = s.corners || {};
          const tok = key => Math.min((c[key] === 'L' ? 100 : c[key] === 'S' ? 30 : 0), cw / 2, chh / 2);
          const lo = a0 + tok(vertical ? (k === 'x0' ? 'tl' : 'tr') : (k === 'y0' ? 'tl' : 'bl'));
          const hi = a1 - tok(vertical ? (k === 'x0' ? 'bl' : 'br') : (k === 'y1' ? 'tr' : 'br'));
          const inward = (vertical ? (k === 'x0' ? 1 : -1) * 120 : (k === 'y0' ? 1 : -1) * 180) * 0; // unused
          const isIn = vertical ? k === 'x0' : k === 'y0';
          const nIn = vertical ? [isIn ? 1 : -1, 0] : [0, isIn ? 1 : -1];
          const N = 41;
          let exposed = 0, snap = 0, wrong = 0, total = 0;
          const seg = [];
          for (let i = 0; i <= N; i++) {
            const t = lo + (hi - lo) * (i / N);
            const bx = vertical ? E : t, by = vertical ? t : E;
            if (bx < 1 || bx > W - 2 || by < 1 || by > H - 2) continue;
            total++;
            const ix = bx + nIn[0] * 6, iy = by + nIn[1] * 6;
            const ox = bx - nIn[0] * 6, oy = by - nIn[1] * 6;
            const rb1 = px(rend, ix, iy), ob = px(rend, ox, oy);
            const oIn = px(orig, ix, iy), oOut = px(orig, ox, oy);
            const rendBoundary = rb1 !== ob;
            const origBoundary = oIn !== oOut;
            if (rendBoundary) {
              exposed++;
              seg.push([Math.round(bx), Math.round(by), origBoundary ? 'snap' : (oIn === oOut ? 'flat' : 'misplaced')]);
              if (origBoundary) snap++;
              else if (oIn === oOut) wrong++;
            }
          }
          report.push({
            ch, list: listName, shape: si, edge: k + '=' + r[k], total, exposed, snap, wrong,
            seg: seg.filter((_, i) => i % 8 === 0).map(p => `${p[0]},${p[1]}:${p[2]}`),
          });
        }
      });
    }
  }
  for (const r of report)
    console.log(`${r.ch} ${r.list}[${r.shape}] ${r.edge} total=${r.total} exposed=${r.exposed} snap=${r.snap} wrong=${r.wrong} ${r.seg.join(' ')}`);
}
main().catch(e => { console.error(e); process.exit(1); });
