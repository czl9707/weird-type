'use strict';

const KAPPA = 0.5522847498;

function tokenizePath(d) {
  const re = /([MLHVZCmlhvzc])|(-?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?)/g;
  const tokens = [];
  let m;
  while ((m = re.exec(d)) !== null) {
    if (m[1] !== undefined) tokens.push({ t: 'cmd', v: m[1] });
    else tokens.push({ t: 'num', v: parseFloat(m[2]) });
  }
  return tokens;
}

// Restricted grammar: absolute M/L/H/V/C/Z only (generated Figma exports).
function parseSubpaths(d) {
  const tokens = tokenizePath(d);
  let i = 0;
  let cx = 0, cy = 0;
  let sx = 0, sy = 0;
  const subpaths = [];
  let segs = null;

  const nextNum = () => {
    if (i >= tokens.length || tokens[i].t !== 'num') {
      throw new Error('expected number at token ' + i);
    }
    return tokens[i++].v;
  };
  const cmd = (c) => {
    if (i >= tokens.length || tokens[i].t !== 'cmd' || tokens[i].v !== c) {
      throw new Error('expected ' + c + ' at token ' + i + ', got ' + JSON.stringify(tokens[i]));
    }
    i++;
  };
  const startSubpath = (x, y) => {
    segs = { start: { x, y }, segs: [] };
    subpaths.push(segs);
    cx = x; cy = y; sx = x; sy = y;
  };

  while (i < tokens.length) {
    const tk = tokens[i];
    if (tk.t !== 'cmd') throw new Error('expected command at token ' + i);
    const c = tk.v;
    if (c !== c.toUpperCase()) throw new Error('relative command not supported: ' + c);
    i++;
    switch (c) {
      case 'M': {
        const x = nextNum(), y = nextNum();
        startSubpath(x, y);
        break;
      }
      case 'L': {
        const x = nextNum(), y = nextNum();
        segs.segs.push({ type: 'line', from: { x: cx, y: cy }, to: { x, y } });
        cx = x; cy = y;
        break;
      }
      case 'H': {
        const x = nextNum();
        segs.segs.push({ type: 'line', from: { x: cx, y: cy }, to: { x, y: cy } });
        cx = x;
        break;
      }
      case 'V': {
        const y = nextNum();
        segs.segs.push({ type: 'line', from: { x: cx, y: cy }, to: { x: cx, y } });
        cy = y;
        break;
      }
      case 'C': {
        const c1x = nextNum(), c1y = nextNum();
        const c2x = nextNum(), c2y = nextNum();
        const x = nextNum(), y = nextNum();
        segs.segs.push({
          type: 'curve',
          from: { x: cx, y: cy },
          c1: { x: c1x, y: c1y },
          c2: { x: c2x, y: c2y },
          to: { x, y }
        });
        cx = x; cy = y;
        break;
      }
      case 'Z': {
        if (Math.abs(cx - sx) > 1e-9 || Math.abs(cy - sy) > 1e-9) {
          segs.segs.push({ type: 'line', from: { x: cx, y: cy }, to: { x: sx, y: sy } });
        }
        cx = sx; cy = sy;
        segs = null;
        break;
      }
      default:
        throw new Error('unsupported command ' + c);
    }
  }
  return subpaths;
}

function lineIntersect(p1, d1, p2, d2) {
  const det = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(det) < 1e-9) throw new Error('parallel tangent lines, not a corner arc');
  const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / det;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}

// Decode a cubic that must be a quarter-circle corner arc (Figma rounded corner).
function decodeArc(seg) {
  const { from: p0, c1, c2, to: p3 } = seg;
  const d1 = { x: c1.x - p0.x, y: c1.y - p0.y };
  const d2 = { x: p3.x - c2.x, y: p3.y - c2.y };
  const l1 = Math.hypot(d1.x, d1.y);
  const l2 = Math.hypot(d2.x, d2.y);
  if (Math.abs(l1 - l2) > 0.02) {
    throw new Error('control offsets differ: ' + l1 + ' vs ' + l2 + ' — not a kappa quarter arc');
  }
  if (Math.abs(d1.x * d2.x + d1.y * d2.y) > 0.02 * l1 * l2) {
    throw new Error('tangents not perpendicular — not a quarter arc');
  }
  const r = l1 / KAPPA;
  const corner = lineIntersect(p0, d1, p3, d2);
  // center: intersection of the inward normals through the arc endpoints
  const n1 = { x: -d1.y / l1, y: d1.x / l1 };
  const n2 = { x: -d2.y / l2, y: d2.x / l2 };
  let center;
  try {
    center = lineIntersect(p0, n1, p3, n2);
  } catch (e) {
    throw new Error('arc center degenerate: ' + e.message);
  }
  const rc = Math.hypot(corner.x - center.x, corner.y - center.y);
  if (Math.abs(rc - r * Math.SQRT2) > 0.03) {
    throw new Error('corner-center distance ' + rc + ' != r*sqrt2 for r ' + r);
  }
  const rp0 = Math.hypot(p0.x - center.x, p0.y - center.y);
  const rp3 = Math.hypot(p3.x - center.x, p3.y - center.y);
  if (Math.abs(rp0 - r) > 0.02 || Math.abs(rp3 - r) > 0.02) {
    throw new Error('endpoints off arc circle: ' + rp0 + ' ' + rp3);
  }
  return { corner, center, r };
}

// Flatten a subpath into polylines for winding computations.
function flattenSubpath(sp, stepsPerCurve) {
  const pts = [sp.start];
  for (const s of sp.segs) {
    if (s.type === 'line') {
      pts.push(s.to);
    } else {
      for (let k = 1; k <= stepsPerCurve; k++) {
        const t = k / stepsPerCurve;
        const mt = 1 - t;
        const x = mt * mt * mt * s.from.x + 3 * mt * mt * t * s.c1.x + 3 * mt * t * t * s.c2.x + t * t * t * s.to.x;
        const y = mt * mt * mt * s.from.y + 3 * mt * mt * t * s.c1.y + 3 * mt * t * t * s.c2.y + t * t * t * s.to.y;
        pts.push({ x, y });
      }
    }
  }
  return pts;
}

function windingCount(polys, p) {
  let w = 0;
  for (const pts of polys) {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      if (a.y <= p.y) {
        if (b.y > p.y && (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y) > 0) w++;
      } else if (b.y <= p.y && (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y) < 0) w--;
    }
  }
  return w;
}

module.exports = { KAPPA, tokenizePath, parseSubpaths, decodeArc, flattenSubpath, windingCount };
