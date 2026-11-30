const fs = require('fs');
const path = require('path');
const rb = require('../lib/rebuild');

const specs = [
  {char:'I',spec:{adds:[{rect:{x0:0,x1:5,y0:0,y1:1},corners:{tl:'S',tr:'S',br:'S',bl:'S'}},{rect:{x0:0,x1:5,y0:4,y1:5},corners:{tl:'S',tr:'S',br:'S',bl:'S'}},{rect:{x0:1,x1:4,y0:1,y1:4},corners:{}}],subs:[{rect:{x0:1,x1:2,y0:1,y1:4},corners:{tr:'S',br:'S'}},{rect:{x0:3,x1:4,y0:1,y1:4},corners:{tl:'S',bl:'S'}}]}},
  {char:'J',spec:{adds:[{corners:{bl:'S',br:'S',tl:'S',tr:'S'},rect:{x0:0,x1:5,y0:0,y1:1}},{corners:{br:'L'},rect:{x0:1,x1:3,y0:0,y1:5}},{corners:{bl:'S',tl:'S'},rect:{x0:0,x1:2,y0:4,y1:5}},{corners:{},rect:{x0:3,x1:5,y0:1,y1:4}}],subs:[{corners:{br:'S',tr:'S'},rect:{x0:0,x1:2,y0:1,y1:4}},{corners:{tl:'S'},rect:{x0:3,x1:5,y0:1,y1:4}}]}},
  {char:'K',spec:{adds:[{rect:{x0:0,x1:2,y0:0,y1:5},corners:{tl:'S',tr:'S',br:'S',bl:'S'}},{rect:{x0:3,x1:5,y0:0,y1:3},corners:{tl:'S',tr:'S',br:'L'}},{rect:{x0:3,x1:5,y0:3,y1:5},corners:{tr:'L',br:'S',bl:'S'}},{rect:{x0:2,x1:3,y0:2,y1:5},corners:{}}],subs:[{rect:{x0:2,x1:3,y0:0,y1:3},corners:{bl:'S',br:'S'}},{rect:{x0:2,x1:3,y0:4,y1:5},corners:{tl:'S',tr:'S'}}]}},
  {char:'L',spec:{adds:[{rect:{x0:0,x1:2,y0:0,y1:5},corners:{tl:'S',tr:'S',bl:'S'}},{rect:{x0:0,x1:5,y0:4,y1:5},corners:{bl:'S',br:'S',tr:'S'}},{rect:{x0:2,x1:3,y0:3,y1:5},corners:{}}],subs:[{rect:{x0:2,x1:5,y0:0,y1:4},corners:{bl:'S'}}]}},
  {char:'M',spec:{adds:[{rect:{x0:0,x1:1,y0:0,y1:5},corners:{tl:'S',bl:'S',br:'S'}},{rect:{x0:4,x1:5,y0:0,y1:5},corners:{tr:'S',bl:'S',br:'S'}},{rect:{x0:0,x1:2.5,y0:0,y1:2},corners:{tl:'S',tr:'L'}},{rect:{x0:2.5,x1:5,y0:0,y1:2},corners:{tl:'L',tr:'S'}},{rect:{x0:1,x1:4,y0:2,y1:3},corners:{}},{rect:{x0:2,x1:3,y0:3,y1:4},corners:{bl:'S',br:'S'}}],subs:[{rect:{x0:1,x1:2,y0:2,y1:5},corners:{tl:'S',tr:'S'}},{rect:{x0:3,x1:4,y0:2,y1:5},corners:{tl:'S',tr:'S'}}]}},
  {char:'N',spec:{adds:[{rect:{x0:0,x1:2,y0:0,y1:5},corners:{tl:'S',bl:'S',br:'S'}},{rect:{x0:0,x1:3,y0:0,y1:3},corners:{tl:'S',tr:'L'}},{rect:{x0:2,x1:3,y0:3,y1:5},corners:{}},{rect:{x0:3,x1:5,y0:3,y1:5},corners:{bl:'L'}},{rect:{x0:4,x1:5,y0:0,y1:5},corners:{tl:'S',tr:'S',br:'S'}},{rect:{x0:3,x1:4,y0:1,y1:3},corners:{}}],subs:[{rect:{x0:2,x1:3,y0:4,y1:5},corners:{tl:'S',tr:'S'}},{rect:{x0:3,x1:4,y0:0,y1:3},corners:{bl:'S',br:'S'}}]}},
];

async function main() {
  const specPath = path.join(__dirname, '..', 'extract', 'spec.json');
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  for (const {char, spec: cs} of specs) {
    spec.chars[char] = cs;
  }
  fs.writeFileSync(specPath, JSON.stringify(spec, null, 1) + '\n');
  console.log('WROTE', specPath);
  const reloaded = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  for (const {char} of specs) {
    const v = await rb.verify(char, reloaded.chars[char]);
    console.log('RESULT', JSON.stringify({char, iou: v.iou, ok: v.ok,
      strictMissing: v.strictMissing, strictExtra: v.strictExtra,
      lingering: v.lingering, badEdges: v.badEdges}));
  }
}
main().catch(e => { console.error(e); process.exit(1); });
