'use strict';

// Skew client engine, shared by the hero page and the home card: renders the
// plate's glyphs on a lattice rebuilt from two independent signed axis
// strengths. The renderer takes the grid definition only; this module owns
// the cursor interaction.
import { glyphD, gridD, type RadiusMode } from './render.ts';
import { buildAxes, skewTaper } from './grid.ts';
import { cubicBezier } from '@/scripts/easing.ts';
import spec from './spec.json';

const SIZE = 480;
const DEFAULTS = { radiusSize: 0.75, carveWidth: 15, radiusMode: 'chamfer' as RadiusMode };

export type SkewScene = { apply(a: number, b: number): void; round(): void };

export function createSkewScene(plate: HTMLElement, opts: { radiusMode?: RadiusMode; leg?: number } = {}): SkewScene {
    const params = { ...DEFAULTS, ...opts };
    const leg = opts.leg ?? 0.35;
    const STEP = 48;
    const cells = Array.from(plate.querySelectorAll<HTMLElement>('[data-ch]')).map(el => ({
        ch: el.dataset.ch as string,
        ink: el.querySelector('svg .ink') as SVGPathElement,
        hair: el.querySelector('svg .hairline'),
    }));
    const hasHair = cells.some(c => c.hair);
    const cache = new Map<string, { ds: string[]; hl: string }>();
    function apply(a: number, b: number) {
        const key = `${a}|${b}`;
        let v = cache.get(key);
        if (!v) {
            const grid = { size: SIZE, axes: buildAxes(SIZE, a, b) };
            const taper = skewTaper(SIZE, a, b) ?? undefined;
            v = {
                ds: cells.map(c => glyphD(spec.chars[c.ch], grid, { ...params, taper })),
                hl: hasHair ? gridD(grid, 1, 1) : "",
            };
            cache.set(key, v);
        }
        cells.forEach((c, i) => {
            c.ink.setAttribute('d', v!.ds[i]);
            if (c.hair) c.hair.setAttribute('d', v!.hl);
        });
    }
    let raf = 0;
    let t0 = 0;
    let playing = false;
    // the catalogue hover's curve — fast attack, long settle, 350ms per step
    const ease = cubicBezier(0.2, 0.8, 0.2, 1);
    function tick(now: number) {
        const t = Math.max(0, (now - t0) / 1000);
        const PTS = [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]];
        const n = PTS.length - 1;
        if (t >= leg * n) {
            apply(1, 1);
            raf = 0;
            playing = false;
            return;
        }
        const u = t / leg;
        const i = Math.floor(u);
        const f = ease(u - i);
        const qa = Math.round((PTS[i][0] + (PTS[i + 1][0] - PTS[i][0]) * f) * STEP) / STEP;
        const qb = Math.round((PTS[i][1] + (PTS[i + 1][1] - PTS[i][1]) * f) * STEP) / STEP;
        apply(qa, qb);
        raf = requestAnimationFrame(tick);
    }
    return {
        apply,
        round() {
            if (playing) return;
            playing = true;
            t0 = performance.now();
            raf = requestAnimationFrame(tick);
        },
    };
}

// cursor drives both signed strengths from the plate center: right/left of
// center bends the horizontal axis, above/below the vertical one, so every
// corner and every edge-middle pose is reachable. Poses are quantized to a
// 1/step grid with hysteresis — without it, cursor wiggle near a step
// boundary flips the lattice between adjacent steps and the plate flickers.
export function bindSkewCursor(scene: SkewScene, plate: HTMLElement, rest = { a: 1, b: 1 }): void {
    const STEP = 48;
    const HYST = 0.7 / STEP;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    let qa = rest.a, qb = rest.b, pending = false;
    const target = { a: rest.a, b: rest.b };
    const snap = (v: number, prev: number) => (Math.abs(v - prev) < HYST ? prev : Math.round(v * STEP) / STEP);
    function frame() {
        pending = false;
        const na = snap(target.a, qa), nb = snap(target.b, qb);
        if (na === qa && nb === qb) return;
        qa = na; qb = nb;
        scene.apply(qa, qb);
    }
    function schedule() {
        if (!pending) {
            pending = true;
            requestAnimationFrame(frame);
        }
    }
    window.addEventListener('pointermove', (e: PointerEvent) => {
        const r = plate.getBoundingClientRect();
        target.a = clamp((e.clientX - (r.left + r.right) / 2) / (r.width / 2));
        target.b = clamp(((r.top + r.bottom) / 2 - e.clientY) / (r.height / 2));
        schedule();
    });
}
