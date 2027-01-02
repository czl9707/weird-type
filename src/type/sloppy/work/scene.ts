import { makeLattice, makeLatticeCircles, compileChar, CHAR_ROWS, R_MAX } from "./engine.ts";
import specJson from "./spec.json";

const spec = specJson as Record<string, any>;

export const WAVE_MIN = 0.2;

export interface SloppyBox {
    ch: string;
    cols: number;
    el: SVGPathElement;
    svg: SVGSVGElement;
    unitX?: number;
    unitY?: number;
}

export interface SloppyRippleScene {
    spawnAt(x: number, y: number): void;
    layout(): void;
}

export function sloppyBoxes(root: HTMLElement): SloppyBox[] {
    return Array.from(root.querySelectorAll<HTMLElement>(".PCell[data-ch]")).map((el) => {
        const ch = el.dataset.ch as string;
        const svg = el.firstElementChild as SVGSVGElement;
        return {
            ch,
            cols: Number(el.dataset.cols),
            el: svg.querySelector(".ink") as SVGPathElement,
            svg,
        };
    });
}

export function createSloppyScene(root: HTMLElement, opts: {
    speed: number;
    decay: number;
    life: number;
    maxRipples?: number;
    decorate?(g: SVGGElement, geo: { pitch: number; origin: { x: number; y: number }; width: number; height: number }): void;
}): SloppyRippleScene {
    const sheet = root.querySelector<SVGSVGElement>(".SheetBg")!;
    const boxes = sloppyBoxes(root);
    return createRippleScene({
        sheet,
        boxes,
        geometry: () => {
            const r = boxes[0].svg.getBoundingClientRect();
            return r.width / boxes[0].cols;
        },
        ...opts,
    });
}

function createRippleScene(opts: {
    sheet: SVGSVGElement;
    boxes: SloppyBox[];
    geometry(): number;
    decorate?(g: SVGGElement, geo: { pitch: number; origin: { x: number; y: number }; width: number; height: number }): void;
    speed: number;
    decay: number;
    life: number;
    maxRipples?: number;
}): SloppyRippleScene {
    const NS = "http://www.w3.org/2000/svg";
    const sheet = opts.sheet;
    const maxRipples = opts.maxRipples ?? 20;

    let pitch = 0;
    let origin = { x: 0, y: 0 };
    let bgPos: { x: number; y: number }[] = [];
    let bgEls: SVGCircleElement[] = [];
    let boxPos: { x: number; y: number }[] = [];

    function layout() {
        const sr = sheet.getBoundingClientRect();
        pitch = opts.geometry();
        sheet.setAttribute("viewBox", `0 0 ${sr.width} ${sr.height}`);
        const b0 = opts.boxes[0]?.svg.getBoundingClientRect();
        origin = b0 ? { x: b0.left - sr.left, y: b0.top - sr.top } : { x: 0, y: 0 };
        boxPos = opts.boxes.map((b) => {
            const r = b.svg.getBoundingClientRect();
            const unit = r.height / CHAR_ROWS;
            return { x: r.left - sr.left + (b.unitX ?? 0) * unit, y: r.top - sr.top + (b.unitY ?? 0) * unit };
        });

        const g = document.createElementNS(NS, "g");
        if (opts.decorate) opts.decorate(g, { pitch, origin, width: sr.width, height: sr.height });
        bgPos = []; bgEls = [];
        const kx0 = Math.ceil(-origin.x / pitch - 1e-6), kx1 = Math.floor((sr.width - origin.x) / pitch + 1e-6);
        const ky0 = Math.ceil(-origin.y / pitch - 1e-6), ky1 = Math.floor((sr.height - origin.y) / pitch + 1e-6);
        const edge = pitch * R_MAX;
        for (let l = ky0 - 1; l <= ky1; l++) for (let k = kx0 - 1; k <= kx1; k++) {
            const x = origin.x + (k + 0.5) * pitch, y = origin.y + (l + 0.5) * pitch;
            if (x < -edge || x > sr.width + edge || y < -edge || y > sr.height + edge) continue;
            const c = document.createElementNS(NS, "circle");
            c.setAttribute("class", "hairline");
            c.setAttribute("cx", String(x));
            c.setAttribute("cy", String(y));
            g.appendChild(c);
            bgEls.push(c);
            bgPos.push({ x, y });
        }
        sheet.replaceChildren(g);
        render(null);
    }

    type Ripple = { at: { x: number; y: number }; t0: number };
    let ripples: Ripple[] = [];
    let raf = 0;

    function render(t: number | null) {
        const rest = pitch * R_MAX;
        const amp = pitch * (R_MAX - WAVE_MIN);
        const band = pitch * 0.5;
        const cap = pitch * WAVE_MIN;
        const cs = bgPos.map((p) => ({ x: p.x, y: p.y, r: rest }));
        if (t !== null) for (const k of ripples) {
            const age = t - k.t0, front = age * opts.speed, fade = Math.exp(-age * opts.decay);
            for (const c of cs) {
                const dist = Math.hypot(c.x - k.at.x, c.y - k.at.y);
                c.r = Math.max(c.r - amp * Math.exp(-(((dist - front) / band) ** 2)) * fade, cap);
            }
        }
        cs.forEach((c, i) => bgEls[i].setAttribute("r", String(c.r)));

        const uSpeed = opts.speed / pitch;
        const uAmp = R_MAX - WAVE_MIN;
        const uBand = 0.5;
        const uCap = WAVE_MIN;
        opts.boxes.forEach((b, bi) => {
            const xs = makeLattice(b.cols, 0, 0, b.cols);
            const ys = makeLattice(CHAR_ROWS, 0, 0, CHAR_ROWS);
            const local = makeLatticeCircles(xs, ys, R_MAX, 0);
            if (t !== null) for (const k of ripples) {
                const age = t - k.t0, front = age * uSpeed, fade = Math.exp(-age * opts.decay);
                const kx = (k.at.x - boxPos[bi].x) / pitch;
                const ky = (k.at.y - boxPos[bi].y) / pitch;
                for (const c of local) {
                    const dist = Math.hypot(c.x - kx, c.y - ky);
                    c.r = Math.max(c.r - uAmp * Math.exp(-(((dist - front) / uBand) ** 2)) * fade, uCap);
                }
            }
            const { valid, ds } = compileChar(spec[b.ch], local);
            if (!valid) throw new Error("glyph failed to compile under ripple: " + b.ch);
            b.el.setAttribute("d", ds.join(" "));
        });
    }

    function frame(nowMs: number) {
        const t = nowMs / 1000;
        ripples = ripples.filter((k) => t - k.t0 < opts.life);
        if (!ripples.length) {
            render(null);
            raf = 0;
            return;
        }
        render(t);
        raf = requestAnimationFrame(frame);
    }

    function spawnAt(x: number, y: number) {
        ripples.push({ at: { x, y }, t0: performance.now() / 1000 });
        if (ripples.length > maxRipples) ripples.shift();
        if (!raf) raf = requestAnimationFrame(frame);
    }

    window.addEventListener("resize", () => {
        ripples = [];
        layout();
    });
    layout();
    return { spawnAt, layout };
}

export function bindCard(plate: HTMLElement): () => void {
    const scene = createSloppyScene(plate, { speed: 520, decay: 2.4, life: 1.4 });
    let busyUntil = 0;
    return () => {
        const now = performance.now();
        if (now < busyUntil) return;
        busyUntil = now + (0.16 + 1.4) * 1000;
        const r = plate.getBoundingClientRect();
        scene.spawnAt(0.3 * r.width, 0.55 * r.height);
        setTimeout(() => scene.spawnAt(0.72 * r.width, 0.5 * r.height), 160);
    };
}
