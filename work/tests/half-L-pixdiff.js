'use strict';
const lib = require('../lib/charlib');
const spec = require('../extract/spec.json');

const baseline = spec.chars.L;
const candidate = { adds: baseline.adds.slice(0, 2), subs: baseline.subs };

// grayscale compare at 600x900: count pixels whose alpha differs materially
async function pixstats(name, s) {
  const c = await lib.compare('L', 'uniform', s);
  console.log('==', name, 'cellIou', c.iou.toFixed(7), 'missing', JSON.stringify(c.missing), 'extra', JSON.stringify(c.extra));
  const px = await lib.pixelIou('L', 'uniform', s);
  console.log('pixelIou', px);
  const lines = c.diff.split('\n');
  console.log(lines.filter((l, i) => i === 0 || /[^. ]/.test(l.slice(3))).join('\n'));
}

(async () => {
  await pixstats('baseline', baseline);
  await pixstats('candidate', candidate);
})();
