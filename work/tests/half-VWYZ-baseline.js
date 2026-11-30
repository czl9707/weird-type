'use strict';
const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');
const uxu = v => Math.round((v / 120) * 8) / 8;
const uyu = v => Math.round((v / 180) * 8) / 8;

(async () => {
  for (const ch of ['V', 'W', 'Y', 'Z']) {
    const spec = lib.loadSpec().chars[ch];
    const v = await rb.verify(ch, spec);
    console.log(ch + ' baseline: iou=' + v.iou + ' strictMissing=' + v.strictMissing.length + ' strictExtra=' + v.strictExtra.length + ' lingering=' + v.lingering + ' badEdges=' + v.badEdges.length + ' ok=' + v.ok);
    if (v.strictMissing.length) console.log('  missing: ' + JSON.stringify(v.strictMissing.map(a => ({ c: [uxu(a.corner.x), uyu(a.corner.y)], r: Math.round(a.rx) }))));
    if (v.strictExtra.length) console.log('  extra: ' + JSON.stringify(v.strictExtra.map(b => ({ c: [uxu(b.x), uyu(b.y)], r: Math.round(b.r) }))));
    const pix = v.iou;
    console.log('  done');
  }
})().catch(e => { console.error(e); process.exit(1); });
