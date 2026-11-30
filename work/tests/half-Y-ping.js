const { chromium } = require('playwright');
(async () => {
  const t0 = Date.now();
  const b = await chromium.launch({ channel: 'chrome' });
  console.log('launched in', Date.now() - t0, 'ms');
  const p = await b.newPage();
  await p.setContent('<h1>hi</h1>');
  console.log('page ok', await p.textContent('h1'));
  await b.close();
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
