'use strict';

// Corner-square audit: for every arc decoded from the original outline, compare
// rendered ink against original ink inside that arc's r x r corner square. Catches
// missing corner rounding and missing junction fillets regardless of what the spec
// declares (raster truth, not spec-derived).

const { loadSpec, gridOf, originalSvg, maskOf } = require('../lib/charlib');
const { renderSvg } = require('../lib/render');
const { outline } = require('../lib/extract');

const CHARS = 'ABCDEFGHIJKLMNO0PQ1R2S3T4U5V6W7X8Y9Z'.split('');
const DIFF_MIN = 20; // AA noise stays under a few dozen px; real corner defects are 100+

async function main() {
  const spec = loadSpec();
  const g = gridOf('uniform');
  const flagged = [];

  for (const ch of CHARS) {
    const orig = await maskOf(originalSvg(ch, 'uniform'));
    const rend = await maskOf(renderSvg(spec.chars[ch], g.x, g.y));
    const black = px => px < 128;
    const at = (arr, x, y) => arr[Math.round(y) * 600 + Math.round(x)];

    for (const arc of outline(originalSvg(ch, 'uniform')).arcs) {
      const p = arc.corner, c = arc.center, r = Math.round(arc.rx);
      if (arc.ry !== arc.rx || r < 10) continue;
      const [xa, xb] = p.x < c.x ? [p.x, c.x] : [c.x, p.x];
      const [ya, yb] = p.y < c.y ? [p.y, c.y] : [c.y, p.y];
      let extraInk = 0, missingInk = 0, samples = 0;
      for (let x = xa + 2; x < xb - 1; x += 3) {
        for (let y = ya + 2; y < yb - 1; y += 3) {
          const d = Math.hypot(x - c.x, y - c.y);
          if (Math.abs(d - r) < 3) continue; // skip the arc edge itself
          samples++;
          const o = black(at(orig, x, y)), e = black(at(rend, x, y));
          if (e && !o) extraInk++;
          if (o && !e) missingInk++;
        }
      }
      if (extraInk > DIFF_MIN || missingInk > DIFF_MIN) {
        flagged.push({ ch, corner: `${p.x},${p.y}`, r, extraInk, missingInk, samples });
      }
    }
  }

  if (!flagged.length) {
    console.log('all corner squares match, 36 chars');
  } else {
    for (const f of flagged) {
      const kind = f.extraInk > f.missingInk ? 'render has extra ink (missing corner rounding)' : 'render missing ink (missing fillet)';
      console.log(`${f.ch} corner(${f.corner}) r=${f.r}: ${kind} — extra=${f.extraInk} missing=${f.missingInk} of ${f.samples}`);
    }
    process.exitCode = 1;
  }
}

main().catch(e => { console.error(e); process.exit(1); });
