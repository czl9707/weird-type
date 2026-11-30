const fs = require('fs');
const rb = require('../lib/rebuild');

const specs = [
  {"char":"1","spec":{"adds":[{"corners":{"tl":"L"},"rect":{"x0":1,"x1":3,"y0":0,"y1":2}},{"corners":{"tr":"S"},"rect":{"x0":2,"x1":4,"y0":0,"y1":4}},{"corners":{},"rect":{"x0":4,"x1":5,"y0":3,"y1":4}},{"corners":{},"rect":{"x0":1,"x1":2,"y0":1,"y1":4}},{"corners":{"bl":"S","br":"S","tl":"S","tr":"S"},"rect":{"x0":0,"x1":5,"y0":4,"y1":5}}],"subs":[{"corners":{"tl":"S","tr":"S"},"rect":{"x0":1,"x1":2,"y0":1,"y1":2}},{"corners":{"br":"S","tr":"S"},"rect":{"x0":1,"x1":2,"y0":1,"y1":4}},{"corners":{"bl":"S"},"rect":{"x0":4,"x1":5,"y0":0,"y1":4}}]},"claimIou":0.9992697736298253},
  {"char":"2","spec":{"adds":[{"rect":{"x0":0,"x1":2,"y0":0,"y1":1.5},"corners":{"tl":"L","bl":"S","br":"S"}},{"rect":{"x0":2,"x1":5,"y0":0,"y1":3},"corners":{"tr":"L","br":"L"}},{"rect":{"x0":0,"x1":3,"y0":2,"y1":4},"corners":{"tl":"L"}},{"rect":{"x0":0,"x1":5,"y0":4,"y1":5},"corners":{"bl":"S","tr":"S","br":"S"}}],"subs":[{"rect":{"x0":2,"x1":3,"y0":1,"y1":2},"corners":{"tl":"S","tr":"S","br":"S"}},{"rect":{"x0":2,"x1":5,"y0":3,"y1":4},"corners":{"tl":"S","bl":"S"}}]},"claimIou":0.9998181680788158},
  {"char":"3","spec":{"adds":[{"rect":{"x0":0,"x1":2,"y0":0,"y1":1.5},"corners":{"tl":"L","bl":"S","br":"S"}},{"rect":{"x0":2,"x1":5,"y0":0,"y1":2},"corners":{"tr":"L","br":"L"}},{"rect":{"x0":1,"x1":2,"y0":2,"y1":3},"corners":{"tl":"S","bl":"S"}},{"rect":{"x0":2,"x1":5,"y0":2,"y1":5},"corners":{"tr":"L","br":"L"}},{"rect":{"x0":0,"x1":2,"y0":3.5,"y1":5},"corners":{"tl":"S","tr":"S","bl":"L"}}],"subs":[{"rect":{"x0":2,"x1":3,"y0":1,"y1":2},"corners":{"tl":"S","tr":"S","br":"S"}},{"rect":{"x0":2,"x1":3,"y0":3,"y1":4},"corners":{"tr":"S","br":"S","bl":"S"}}]},"claimIou":0.9997805170731474},
  {"char":"4","spec":{"adds":[{"rect":{"x0":0,"x1":1,"y0":0,"y1":4},"corners":{"bl":"S","tl":"S","tr":"S"}},{"rect":{"x0":2,"x1":4,"y0":0,"y1":4},"corners":{"tl":"S","tr":"S"}},{"rect":{"x0":0,"x1":5,"y0":3,"y1":4},"corners":{"bl":"S","br":"S","tr":"S"}},{"rect":{"x0":2,"x1":4,"y0":4,"y1":5},"corners":{"bl":"S","br":"S"}},{"rect":{"x0":1,"x1":2,"y0":2,"y1":5},"corners":{}},{"rect":{"x0":4,"x1":5,"y0":2,"y1":3},"corners":{}},{"rect":{"x0":4,"x1":5,"y0":4,"y1":5},"corners":{}}],"subs":[{"rect":{"x0":1,"x1":2,"y0":2,"y1":3},"corners":{"bl":"S","br":"S"}},{"rect":{"x0":4,"x1":5,"y0":2,"y1":3},"corners":{"bl":"S"}},{"rect":{"x0":1,"x1":2,"y0":4,"y1":5},"corners":{"tr":"S"}},{"rect":{"x0":4,"x1":5,"y0":4,"y1":5},"corners":{"tl":"S"}}]},"claimIou":0.9998811094517985},
  {"char":"5","spec":{"adds":[{"rect":{"x0":0,"x1":5,"y0":0,"y1":1},"corners":{"tl":"S","tr":"S","br":"S"}},{"rect":{"x0":0,"x1":2,"y0":0,"y1":3},"corners":{"tl":"S","bl":"S"}},{"rect":{"x0":0,"x1":3,"y0":0,"y1":2},"corners":{"tl":"S"}},{"rect":{"x0":2,"x1":5,"y0":2,"y1":5},"corners":{"tl":"L","tr":"L","br":"L"}},{"rect":{"x0":0,"x1":2,"y0":3.5,"y1":5},"corners":{"tl":"S","tr":"S","bl":"S"}}],"subs":[{"rect":{"x0":2,"x1":5,"y0":1,"y1":2},"corners":{"tl":"S"}},{"rect":{"x0":2,"x1":3,"y0":3,"y1":4},"corners":{"tr":"S","br":"S","bl":"S"}}]},"claimIou":0.9998423659228064},
  {"char":"7","spec":{"adds":[{"rect":{"x0":0,"x1":5,"y0":0,"y1":1},"corners":{"tl":"S","tr":"S","bl":"S"}},{"rect":{"x0":3,"x1":5,"y0":0,"y1":5},"corners":{"tr":"S","br":"S","bl":"S"}},{"rect":{"x0":2,"x1":4,"y0":0,"y1":2},"corners":{}}],"subs":[{"rect":{"x0":2,"x1":3,"y0":1,"y1":2},"corners":{"tr":"S"}}]},"claimIou":0.9999642909431119}
];

const path = __dirname + '/../extract/spec.json';
const spec = JSON.parse(fs.readFileSync(path, 'utf8'));

(async () => {
  const results = [];
  for (const {char, spec: cs, claimIou} of specs) {
    const before = await rb.verify(char, spec.chars[char]);
    spec.chars[char] = cs;
    const after = await rb.verify(char, spec.chars[char]);
    results.push({
      char,
      claimIou,
      iouBefore: before.iou,
      iouAfter: after.iou,
      ok: after.ok,
      dropped: claimIou - after.iou
    });
  }
  fs.writeFileSync(path, JSON.stringify(spec, null, 1) + '\n');
  for (const r of results) {
    const flag = r.dropped > 0.0005 ? ' FLAG' : '';
    console.log(JSON.stringify({char: r.char, iou: r.iouAfter, ok: r.ok, claimIou: r.claimIou, iouBefore: r.iouBefore, dropped: r.dropped}) + flag);
  }
})();
