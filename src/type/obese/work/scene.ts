// Obese reactive-grid scene, shared by the hero cursor plate and the home
// card's scripted round. Renderer- and grid-agnostic: every knob arrives as
// a parameter, nothing reads CSS.
import { renderSvg } from "@/type/obese/work/render.ts";
import { cubicBezier } from "@/scripts/easing.ts";
import specJson from "@/type/obese/work/spec.json";

const spec = specJson as Record<string, any>;

// Quadratic progression the reactive grid drives: o in [-1, 1] bunches the
// five cells toward one end of the axis. Poses: qx < 0 left-heavy, qy < 0
// bottom-heavy (the y flip happens here, in the uy call).
export function obeseProgression(o: number, total: number, xMax: number): number[] {
    const step = xMax * Math.abs(o);
    let w = [0, 1, 2, 3, 4].map((i) => Math.pow(150 + i * step, 2));
    if (o < 0) w = w.reverse();
    const sum = w.reduce((a, b) => a + b, 0);
    w = w.map((v) => (v * total) / sum);
    const b = [0];
    for (let i = 0; i < 4; i++) b.push(b[i] + w[i]);
    b.push(total);
    return b;
}

export function obeseHairD(ux: number[], uy: number[]): string {
    return ux.slice(1, -1).map((x) => `M${x} 0V900`).join("")
        + uy.slice(1, -1).map((y) => `M0 ${y}H600`).join("");
}

// the home card rests at the left-bottom pose — the engine's scripted pass
// starts and ends here
export const OBESE_CARD_REST = { qx: -1, qy: -1, xMax: 30 };

export interface ObeseCell {
    ch: string;
    ink: SVGPathElement;
    hair: SVGPathElement | null;
}

export function obeseCells(root: HTMLElement): ObeseCell[] {
    return Array.from(root.querySelectorAll<HTMLElement>(".PCell[data-ch]")).map((el) => ({
        ch: el.dataset.ch as string,
        ink: el.querySelector("svg .ink") as SVGPathElement,
        hair: el.querySelector("svg .hairline"),
    }));
}

export interface ObeseScene {
    apply(qx: number, qy: number): void;
    round(): void;
}

export function createObeseScene(root: HTMLElement, opts: {
    xMax: number;
    leg?: number; // seconds per segment of the scripted round
}): ObeseScene {
    const xMax = opts.xMax;
    const leg = opts.leg ?? 0.35;
    const STEP = 48;
    const cells = obeseCells(root);
    const cache = new Map<string, { ds: string[]; h: string }>();
    function apply(qx: number, qy: number) {
        const key = `${qx}|${qy}`;
        let v = cache.get(key);
        if (!v) {
            const ux = obeseProgression(qx, 600, xMax), uy = obeseProgression(-qy, 900, xMax);
            v = {
                ds: cells.map((c) => renderSvg(spec.chars[c.ch], ux, uy).match(/ d="([^"]+)"/)![1]),
                h: obeseHairD(ux, uy),
            };
            cache.set(key, v);
        }
        cells.forEach((c, i) => {
            c.ink.setAttribute("d", v!.ds[i]);
            if (c.hair) c.hair.setAttribute("d", v.h);
        });
    }
    let raf = 0;
    let t0 = 0;
    let playing = false;
    // the catalogue hover's curve — fast attack, long settle, 350ms per step
    const ease = cubicBezier(0.2, 0.8, 0.2, 1);
    function tick(now: number) {
        const t = Math.max(0, (now - t0) / 1000);
        const PTS = [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
        const n = PTS.length - 1;
        if (t >= leg * n) {
            apply(-1, -1);
            raf = 0;
            playing = false;
            return;
        }
        const u = t / leg;
        const i = Math.floor(u);
        const f = ease(u - i);
        const qx = Math.round((PTS[i][0] + (PTS[i + 1][0] - PTS[i][0]) * f) * STEP) / STEP;
        const qy = Math.round((PTS[i][1] + (PTS[i + 1][1] - PTS[i][1]) * f) * STEP) / STEP;
        apply(qx, qy);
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

// cursor deflection: the pointer offset sets the pose, quantized to a
// 1/step grid with hysteresis — without it, cursor wiggle near a clamp edge
// flips the grid between adjacent steps and the plate visibly flickers
export function bindObeseCursor(scene: ObeseScene, plate: HTMLElement): void {
    const STEP = 48;
    const HYST = 0.7 / STEP;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    let qx = 0, qy = 0, pending = false;
    const target = { x: 0, y: 0 };
    const snap = (v: number, prev: number) => (Math.abs(v - prev) < HYST ? prev : Math.round(v * STEP) / STEP);
    function frame() {
        pending = false;
        const nx = snap(target.x, qx), ny = snap(target.y, qy);
        if (nx === qx && ny === qy) return;
        qx = nx; qy = ny;
        scene.apply(qx, qy);
    }
    function schedule() {
        if (!pending) {
            pending = true;
            requestAnimationFrame(frame);
        }
    }
    window.addEventListener("pointermove", (e: PointerEvent) => {
        const r = plate.getBoundingClientRect();
        target.x = -clamp((e.clientX - (r.left + r.right) / 2) / (r.width / 2));
        target.y = clamp((e.clientY - (r.top + r.bottom) / 2) / (r.height / 2));
        schedule();
    });
}
