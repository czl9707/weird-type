const fs = require('fs');
const path = require('path');
const rb = require('../lib/rebuild');

const specs = [
  {"char":"P","spec":{"adds":[{"rect":{"x0":0,"x1":5,"y0":0,"y1":3},"corners":{"tl":"S","tr":"L","br":"L"}},{"rect":{"x0":0,"x1":2,"y0":0,"y1":5},"corners":{"bl":"S","br":"S"}},{"rect":{"x0":2,"x1":3,"y0":3,"y1":4},"corners":{}}],"subs":[{"rect":{"x0":2,"x1":3,"y0":1,"y1":2},"corners":{"tl":"S","tr":"S","br":"S","bl":"S"}},{"rect":{"x0":2,"x1":5,"y0":3,"y1":5},"corners":{"tl":"S"}}]},"claimIou":0.999439},
  {"char":"Q","spec":{"adds":[{"rect":{"x0":0,"x1":5,"y0":0,"y1":4},"corners":{"tl":"L","tr":"L","br":"L"}},{"rect":{"x0":0,"x1":3,"y0":3,"y1":5},"corners":{"bl":"L","br":"L"}},{"rect":{"x0":3,"x1":5,"y0":4,"y1":5},"corners":{"tr":"S","br":"S","bl":"L"}}],"subs":[{"rect":{"x0":2,"x1":3,"y0":1,"y1":4},"corners":{"tl":"S","tr":"S","br":"S","bl":"S"}}]},"claimIou":0.9989679971155735},
  {"char":"R","spec":{"adds":[{"corners":{"bl":"S","br":"S","tl":"S"},"rect":{"x0":0,"x1":2,"y0":0,"y1":5}},{"corners":{"br":"L","tr":"L"},"rect":{"x0":2,"x1":5,"y0":0,"y1":3}},{"corners":{"bl":"S","br":"S","tr":"L"},"rect":{"x0":3,"x1":5,"y0":3,"y1":5}},{"corners":{},"rect":{"x0":2,"x1":3,"y0":3,"y1":5}}],"subs":[{"corners":{"bl":"S","br":"S","tl":"S","tr":"S"},"rect":{"x0":2,"x1":3,"y0":1,"y1":3}},{"corners":{"tl":"S","tr":"S"},"rect":{"x0":2,"x1":3,"y0":4,"y1":5}}]},"claimIou":0.999855000767643},
  {"char":"S","spec":{"adds":[{"rect":{"x0":0,"x1":3,"y0":0,"y1":3},"corners":{"tl":"L","bl":"L"}},{"rect":{"x0":3,"x1":5,"y0":0,"y1":1.5944},"corners":{"tr":"L","br":"L","bl":"S"}},{"rect":{"x0":3,"x1":5,"y0":2,"y1":5},"corners":{"tr":"L","br":"L"}},{"rect":{"x0":0,"x1":2,"y0":3.4056,"y1":5},"corners":{"tl":"L","bl":"L","tr":"S"}},{"rect":{"x0":2,"x1":4,"y0":3,"y1":5},"corners":{}}],"subs":[{"rect":{"x0":2.05,"x1":3,"y0":1,"y1":2},"corners":{"tl":"S","tr":"S","bl":"S"}},{"rect":{"x0":2,"x1":3,"y0":3,"y1":4},"corners":{"bl":"S","br":"S","tr":"S"}}]},"claimIou":0.9997961939785399},
  {"char":"T","spec":{"adds":[{"rect":{"x0":0,"x1":5,"y0":0,"y1":1},"corners":{"tl":"S","tr":"S","br":"S","bl":"S"}},{"rect":{"x0":1,"x1":4,"y0":0,"y1":2},"corners":{}},{"rect":{"x0":2,"x1":3,"y0":0,"y1":5},"corners":{"bl":"S","br":"S"}}],"subs":[{"rect":{"x0":0,"x1":2,"y0":1,"y1":5},"corners":{"tr":"S"}},{"rect":{"x0":3,"x1":5,"y0":1,"y1":5},"corners":{"tl":"S"}}]},"claimIou":0.9999173728704148},
  {"char":"U","spec":{"adds":[{"corners":{"bl":"L","tl":"S","tr":"S"},"rect":{"x0":0,"x1":2,"y0":0,"y1":5}},{"corners":{"br":"L","tl":"S","tr":"S"},"rect":{"x0":3,"x1":5,"y0":0,"y1":5}},{"corners":{"bl":"L","br":"L"},"rect":{"x0":0,"x1":5,"y0":2,"y1":5}}],"subs":[{"corners":{"bl":"S","br":"S"},"rect":{"x0":2,"x1":3,"y0":0,"y1":3}}]},"claimIou":0.9999149927318786},
];

(async () => {
  const specPath = path.join(__dirname, '..', 'extract', 'spec.json');
  const raw = fs.readFileSync(specPath, 'utf8');
  const doc = JSON.parse(raw);

  for (const { char, spec } of specs) {
    doc.chars[char] = spec;
  }
  fs.writeFileSync(specPath, JSON.stringify(doc, null, 2) + '\n');

  for (const { char, spec, claimIou } of specs) {
    const v = await rb.verify(char, spec);
    const drop = claimIou - v.iou;
    console.log(JSON.stringify({
      char, iou: v.iou, ok: v.ok, claimIou, drop,
      strictMissing: v.strictMissing, strictExtra: v.strictExtra,
      lingering: v.lingering, badEdges: v.badEdges,
      flagged: drop > 0.0005,
    }));
  }
})();
