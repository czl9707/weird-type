'use strict';
// Half-edge review for char '3': every .5 edge in spec vs original outline.
const rb = require('../lib/rebuild');
const lib = require('../lib/charlib');

(async () => {
  const spec = JSON.parse(JSON.stringify(require('../extract/spec.json').chars['3']));
  const v = await rb.verify('3', spec);
  console.log('verify:', JSON.stringify({
    iou: v.iou, strictMissing: v.strictMissing, strictExtra: v.strictExtra,
    lingering: v.lingering, badEdges: v.badEdges, ok: v.ok,
  }));
  const pi = await lib.pixelIou('3', 'uniform', spec);
  console.log('pixelIou:', pi);
  const diff = await lib.compare('3', 'uniform', spec);
  console.log('diff px:', JSON.stringify(diff.diff));
})();
