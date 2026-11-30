'use strict';
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');
const spec = lib.loadSpec().chars['5'];
(async () => {
  const cmp = await lib.compare('5', 'uniform', spec);
  console.log('baseline missing', JSON.stringify(cmp.missing));
  console.log('baseline extra', JSON.stringify(cmp.extra));
  process.exit(0);
})();
