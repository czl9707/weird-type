'use strict';

// CSS cubic-bezier easing, solved by bisection on the x axis
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (u: number) => number {
    const bez = (t: number, a: number, b: number) =>
        3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
    return (u: number) => {
        let lo = 0, hi = 1;
        for (let k = 0; k < 24; k++) {
            const mid = (lo + hi) / 2;
            if (bez(mid, x1, x2) < u) lo = mid; else hi = mid;
        }
        return bez((lo + hi) / 2, y1, y2);
    };
}
