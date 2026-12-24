'use strict';

// Skew client engine, shared by the hero page and the home card: renders the
// plate's glyphs on a lattice rebuilt from two independent axis strengths.
// The renderer takes the grid definition only; this module owns the cursor
// interaction.
import { glyphD } from './render.ts';
import { buildAxes, skewTaper } from './grid.ts';
import spec from './spec.json';

const SIZE = 480;
const DEFAULTS = { radiusSize: 0.75, carveWidth: 15, radiusMode: 'chamfer' as const };

export type SkewScene = { apply(a: number, b: number): void };

export function createSkewScene(plate: HTMLElement): SkewScene {
    const cells = Array.from(plate.querySelectorAll<HTMLElement>('[data-ch]')).map(el => ({
        ch: el.dataset.ch as string,
        ink: el.querySelector('svg .ink') as SVGPathElement,
    }));
    return {
        apply(a: number, b: number) {
            const grid = { size: SIZE, axes: buildAxes(SIZE, a, b) };
            const taper = skewTaper(SIZE, a, b) ?? undefined;
            for (const c of cells) c.ink.setAttribute('d', glyphD(spec.chars[c.ch], grid, { skewA: 1, skewB: 1, ...DEFAULTS, taper }));
        },
    };
}

// pointer drives the two strengths independently: x across the plate bends
// the top edge, y bends the right edge (top-right corner = full skew). Poses
// are quantized to a 1/step grid with hysteresis — without it, cursor wiggle
// near a step boundary flips the lattice between adjacent steps and the
// plate visibly flickers. Leaving the plate eases back to the rest pose.
export function bindSkewCursor(scene: SkewScene, plate: HTMLElement, rest = { a: 1, b: 1 }): void {
    const STEP = 48;
    const HYST = 0.7 / STEP;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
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
    plate.addEventListener('pointermove', (e: PointerEvent) => {
        const r = plate.getBoundingClientRect();
        target.a = clamp01((e.clientX - r.left) / r.width);
        target.b = clamp01(1 - (e.clientY - r.top) / r.height);
        schedule();
    });
    plate.addEventListener('pointerleave', () => {
        target.a = rest.a;
        target.b = rest.b;
        schedule();
    });
}
