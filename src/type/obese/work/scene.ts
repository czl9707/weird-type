import { renderD } from "@/type/obese/work/engine.ts";
import { cubicBezier } from "@/scripts/easing.ts";
import specJson from "@/type/obese/work/spec.json";

const spec = specJson as Record<string, any>;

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
    leg?: number;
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
                ds: cells.map((c) => renderD(spec.chars[c.ch], ux, uy)),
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

export function bindCard(plate: HTMLElement): () => void {
    const scene = createObeseScene(plate, { xMax: OBESE_CARD_REST.xMax, leg: 0.35 });
    return () => scene.round();
}

export function obesePose(ch: string, qx: number, qy: number, xMax: number): { d: string; hair: string } {
    const ux = obeseProgression(qx, 600, xMax);
    const uy = obeseProgression(-qy, 900, xMax);
    return { d: renderD(spec.chars[ch], ux, uy), hair: obeseHairD(ux, uy) };
}
