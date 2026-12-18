// The sloppy ripple scene, shared by the type page's cursor sheet and the
// home card's scripted round: one full-bleed sheet of hairline circles on
// the mark's own pitch, and the mark's glyph paths recompiled live as
// expanding rings thin the circle radii. The sheet is the glyph lattice
// extended past the sheet's edges, so sheet circles and glyph circles sit
// on one continuous grid. Glyphs compile in their unit space — the SSR rest
// state and the engine's renders share one path.
//
// All knobs arrive as parameters; nothing reads CSS. Triggers are the
// caller's: spawnAt(x, y) in sheet pixel coordinates (the type page spawns
// on cursor travel, the card on a scripted two-ripple round). Resize
// re-layouts the sheet here.
import { makeLattice, makeLatticeCircles, compileChar, CHAR_ROWS, R_MAX } from "./render.ts";
import specJson from "./spec.json";

const spec = specJson as Record<string, any>;

// rest state sits at the R_MAX ceiling; passing waves shrink each circle
// toward this floor, so ripples read as dips in the ink
export const WAVE_MIN = 0.2;

export interface SloppyBox {
    ch: string;
    cols: number;
    el: SVGPathElement;
    // the svg carrying el; boxes may share one svg (a text-run mark)
    svg: SVGSVGElement;
    // the glyph's lattice origin inside svg, in unit coords (0 when each
    // glyph has its own svg)
    unitX?: number;
    unitY?: number;
}

export interface SloppyRippleScene {
    // spawn a ripple at sheet pixel coordinates
    spawnAt(x: number, y: number): void;
    layout(): void;
}

// cell extraction over the plate markup SloppyPlate.astro ships: one .PCell
// wrapper per glyph carrying data-cols and its own svg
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

// scene bound to a SloppyPlate root: the sheet svg and glyph cells the
// component ships, pitch from the first glyph cell (its svg spans
// cols × pitch)
export function createSloppyScene(root: HTMLElement, opts: {
    speed: number;   // wave front, px/s
    decay: number;   // amplitude falloff, 1/s
    life: number;    // s before a ripple is cut off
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

export function createRippleScene(opts: {
    sheet: SVGSVGElement;
    boxes: SloppyBox[];
    // lattice pitch in px — the type page locks it to the char area's track
    // width, the card to the mark's char-unit
    geometry(): number;
    // extra sheet decoration under the circles (the type page's whisper
    // grid + dotted frame); receives the resolved lattice geometry
    decorate?(g: SVGGElement, geo: { pitch: number; origin: { x: number; y: number }; width: number; height: number }): void;
    speed: number;   // wave front, px/s
    decay: number;   // amplitude falloff, 1/s
    life: number;    // s before a ripple is cut off
    maxRipples?: number;
}): SloppyRippleScene {
    const NS = "http://www.w3.org/2000/svg";
    const sheet = opts.sheet;
    const maxRipples = opts.maxRipples ?? 20;

    let pitch = 0;
    let origin = { x: 0, y: 0 };
    // sheet circle centers + elements, resolved at layout; radii are
    // computed per render from the ripple state
    let bgPos: { x: number; y: number }[] = [];
    let bgEls: SVGCircleElement[] = [];
    // glyph box origins in sheet px, resolved at layout
    let boxPos: { x: number; y: number }[] = [];

    function layout() {
        const sr = sheet.getBoundingClientRect();
        pitch = opts.geometry();
        sheet.setAttribute("viewBox", `0 0 ${sr.width} ${sr.height}`);
        // the sheet's lattice origin is the first glyph box's top-left, so
        // the sheet's rules and circles line up exactly with the glyphs
        const b0 = opts.boxes[0]?.svg.getBoundingClientRect();
        origin = b0 ? { x: b0.left - sr.left, y: b0.top - sr.top } : { x: 0, y: 0 };
        boxPos = opts.boxes.map((b) => {
            const r = b.svg.getBoundingClientRect();
            const unit = r.height / CHAR_ROWS;
            return { x: r.left - sr.left + (b.unitX ?? 0) * unit, y: r.top - sr.top + (b.unitY ?? 0) * unit };
        });

        const g = document.createElementNS(NS, "g");
        if (opts.decorate) opts.decorate(g, { pitch, origin, width: sr.width, height: sr.height });
        // circles kept while they intersect the sheet at all (center within
        // one radius of the edge), so cells clipped by the frame keep their
        // circles and the grid reads as continuing past the crop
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

        // glyph ink: the same ripple field in each box's unit lattice, so
        // the compiled paths stay resolution-independent (smaller sums only
        // loosen the bitangent bound — every adjacent pair stays valid)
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
