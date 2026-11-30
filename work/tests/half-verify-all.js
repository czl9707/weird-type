'use strict';
// Full verify across all chars: iou, strict arcs, badEdges, ok.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

(async () => {
  const spec = lib.loadSpec();
  const rows = [];
  for (const ch of Object.keys(spec.chars)) {
    const v = await rb.verify(ch, spec.chars[ch]);
    rows.push({ ch, iou: v.iou, ok: v.ok, sm: v.strictMissing.length, se: v.strictExtra.length, ling: v.lingering, be: v.badEdges });
    console.log(ch, 'iou=' + v.iou.toFixed(6), 'ok=' + v.ok, 'strictMissing=' + v.strictMissing.length, 'strictExtra=' + v.strictExtra.length, 'lingering=' + v.lingering, 'badEdges=' + JSON.stringify(v.badEdges));
    if (!v.ok && !v.badEdges.length && (v.strictMissing.length || v.strictExtra.length))
      console.log('  missing:', JSON.stringify(v.strictMissing), 'extra:', JSON.stringify(v.strictExtra));
  }
  console.log('minIou=' + Math.min(...rows.map(r => r.iou)).toFixed(6));
})().catch(e => { console.error(e); process.exit(1); });
