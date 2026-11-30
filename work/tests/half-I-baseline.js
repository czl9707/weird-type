const rb = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/rebuild');
const lib = require('/home/zain_chen/kiyo-n-zane/obese-type/work/lib/charlib');
const spec = require('/home/zain_chen/kiyo-n-zane/obese-type/work/extract/spec.json');

(async () => {
  const cur = spec.chars.I;
  console.log('BASELINE verify:', JSON.stringify(await rb.verify('I', cur)));
  console.log('BASELINE pixelIou:', await lib.pixelIou('I', 'uniform', cur));
})();
