// The obese reactive-grid scene, shared by the hero page's cursor plate and
// the home card's scripted round: the deflected boundary tables (quadratic
// progression), the pose cache, and the ink/hairline re-render per pose.
// Markup lives in components/ObesePlate.astro; this module is renderer- and
// grid-agnostic — every knob arrives as a parameter, nothing reads CSS.
import { renderSvg } from "@/type/obese/work/render.ts";
import specJson from "@/type/obese/work/spec.json";

const spec = specJson as Record<string, any>;

const UNIFORM = spec.grids["uniform-grid"];

// ink path of one char on the uniform reference grid
export function obeseGlyphD(ch: string): string {
    return renderSvg(spec.chars[ch], UNIFORM.x, UNIFORM.y).match(/ d="([^"]+)"/)![1];
}

// Deflected obese lattices — the quadratic progression the reactive grid
// drives: o in [-1, 1] bunches the five cells toward the start (o < 0) or
// the end (o > 0) of the axis. Pose coordinates (qx, qy): qx < 0 is
// left-heavy, qy < 0 bottom-heavy (the y flip happens here, in the uy call).
export function obeseProgression(o: number, total: number, xMax: number, n = 150): number[] {
    const step = xMax * Math.abs(o);
    let w = [0, 1, 2, 3, 4].map((i) => Math.pow(n + i * step, 2));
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

// Glyph ink + interior hairlines at a deflected pose — the SSR rest state
// and the client engine's apply() share this one path.
export function obesePose(ch: string, qx: number, qy: number, xMax: number): { d: string; hair: string } {
    const ux = obeseProgression(qx, 600, xMax);
    const uy = obeseProgression(-qy, 900, xMax);
    const d = renderSvg(spec.chars[ch], ux, uy).match(/ d="([^"]+)"/)![1];
    return { d, hair: obeseHairD(ux, uy) };
}

// the home card rests at the left-bottom pose — the engine's scripted pass
// starts and ends here
export const OBESE_CARD_REST = { qx: -1, qy: -1, xMax: 30 };

export interface ObeseCell {
    ch: string;
    ink: SVGPathElement;
    hair: SVGPathElement | null;
}

// cell extraction over the plate markup ObesePlate.astro ships: one .PCell
// wrapper per glyph carrying svg .ink and .hairline paths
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
    // seconds per segment of the scripted round
    leg?: number;
    step?: number;
}): ObeseScene {
    const xMax = opts.xMax;
    const leg = opts.leg ?? 0.35;
    const STEP = opts.step ?? 48;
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
    const ease = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);
    function tick(now: number) {
        const t = Math.max(0, (now - t0) / 1000);
        // rest pose first and last: lb → rt → lt → rb → lb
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

// cursor deflection for the hero plate: the pointer offset from the plate
// center sets the pose, quantized to a 1/step grid with hysteresis —
// without the hysteresis, cursor wiggle near a clamp edge flips the grid
// between adjacent steps and the plate visibly flickers
export function bindObeseCursor(scene: ObeseScene, plate: HTMLElement, step = 48): void {
    const HYST = 0.7 / step;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    let qx = 0, qy = 0, pending = false;
    const target = { x: 0, y: 0 };
    const snap = (v: number, prev: number) => (Math.abs(v - prev) < HYST ? prev : Math.round(v * step) / step);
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
