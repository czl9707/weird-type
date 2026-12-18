// Shared plate animation engines, initialized per root — the home index
// cards, the hero, anything with the right markup.
//
// Obese engine: the hero plate's reactive grid — glyph cells re-render their
// ink and construction hairlines per deflection step (boundary rules and dot
// fill stay static, as on the hero page). The card rests at the left-bottom
// pose; `round()` replays one scripted pass over the other corners —
// lb → rt → lt → rb → lb. Entering triggers nothing by itself; callers wire it.
//
// Sloppy engine: two ripples (center-left, then center-right following)
// thinning the full-bleed lattice sheet and the wordmark's own circles. The
// sheet is the wordmark's own lattice extended to the root's edges — the
// pitch is the mark's char-unit, the origin the mark's top-left — so sheet
// circles and glyph circles sit on one continuous grid. Glyphs compile in
// their unit space, matching the SSR rest state. Default trigger: one round
// on mouseenter, not stopped by the cursor leaving; pass { manual: true } to
// drive ripples yourself via spawnAt().
import { renderSvg } from "@/type/obese/work/render.ts";
import obeseSpecJson from "@/type/obese/work/spec.json";
import { obeseProg, obeseHairD } from "./lib.ts";
import {
    makeLattice, makeLatticeCircles, compileChar, CHAR_ROWS, R_MAX,
} from "@/type/sloppy/work/render.ts";
import sloppySpecJson from "@/type/sloppy/work/spec.json";

const obeseSpec = obeseSpecJson as Record<string, any>;
const sloppySpec = sloppySpecJson as Record<string, any>;

type ObeseCell = { ch: string; ink: SVGPathElement; hair: SVGPathElement | null };

// card / plate-band markup: a .PCell wrapper per glyph carrying svg .ink and
// .hairline paths
function obesePlateCells(root: HTMLElement): ObeseCell[] {
    return Array.from(root.querySelectorAll<HTMLElement>(".PCell[data-ch]")).map(el => ({
        ch: el.dataset.ch as string,
        ink: el.querySelector("svg .ink") as SVGPathElement,
        hair: el.querySelector("svg .hairline"),
    }));
}

// plate engines take their timing from CSS custom properties on the root
// element — the knob blocks in PlatesGrid.astro. Unitless numbers: seconds,
// px/s, 1/s.
function animNum(root: HTMLElement, name: string): number {
    const v = Number.parseFloat(getComputedStyle(root).getPropertyValue(name));
    if (Number.isNaN(v)) throw new Error("plate engine missing timing var " + name);
    return v;
}

function obeseEngine(root: HTMLElement, extract: (r: HTMLElement) => ObeseCell[] = obesePlateCells) {
    const spec = obeseSpec;
    const STEP = 48;
    const SEG = animNum(root, "--obese-leg");
    const cells = extract(root);
    const cache = new Map<string, { ds: string[]; h: string }>();
    function apply(qx: number, qy: number) {
        const key = `${qx}|${qy}`;
        let v = cache.get(key);
        if (!v) {
            const ux = obeseProg(qx, 600), uy = obeseProg(-qy, 900);
            v = {
                ds: cells.map(c => renderSvg(spec.chars[c.ch], ux, uy).match(/ d="([^"]+)"/)![1]),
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
        if (t >= SEG * n) {
            apply(-1, -1);
            raf = 0;
            playing = false;
            return;
        }
        const u = t / SEG;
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

function sloppyEngine(root: HTMLElement, opts: { manual?: boolean } = {}) {
    const spec = sloppySpec;
    const NS = "http://www.w3.org/2000/svg";
    const WAVE_MIN = 0.2;
    const SPEED = animNum(root, "--ripple-speed");
    const DECAY = animNum(root, "--ripple-decay");
    const LIFE = animNum(root, "--ripple-life");
    const bg = root.querySelector<SVGSVGElement>(".LatticeBg")!;
    const mark = root.querySelector<SVGSVGElement>(".MarkLine")!;
    const gpaths = Array.from(mark.querySelectorAll<SVGPathElement>("path")).map(p => ({
        el: p,
        ch: p.dataset.ch!,
        cols: Number(p.dataset.cols),
        x: Number(p.dataset.x),
    }));

    let pitch = 0;
    let bgPos: { x: number; y: number }[] = [];
    let bgEls: SVGCircleElement[] = [];

    function layout() {
        const pr = root.getBoundingClientRect();
        const mr = mark.getBoundingClientRect();
        pitch = mr.height / CHAR_ROWS;
        const gx = mr.left - pr.left, gy = mr.top - pr.top;
        bg.setAttribute("viewBox", `0 0 ${pr.width} ${pr.height}`);
        const kx0 = Math.ceil(-gx / pitch - 1e-6), kx1 = Math.floor((pr.width - gx) / pitch + 1e-6);
        const ky0 = Math.ceil(-gy / pitch - 1e-6), ky1 = Math.floor((pr.height - gy) / pitch + 1e-6);
        const g = document.createElementNS(NS, "g");
        bgPos = []; bgEls = [];
        for (let l = ky0 - 1; l <= ky1; l++) for (let k = kx0 - 1; k <= kx1; k++) {
            const x = gx + (k + 0.5) * pitch, y = gy + (l + 0.5) * pitch;
            if (x < -pitch || x > pr.width + pitch || y < -pitch || y > pr.height + pitch) continue;
            const c = document.createElementNS(NS, "circle");
            c.setAttribute("class", "hairline");
            c.setAttribute("cx", String(x));
            c.setAttribute("cy", String(y));
            g.appendChild(c);
            bgEls.push(c);
            bgPos.push({ x, y });
        }
        bg.replaceChildren(g);
        render(null);
    }

    type Ripple = { at: { x: number; y: number }; t0: number };
    let ripples: Ripple[] = [];
    let raf = 0;
    let playing = false;

    function render(t: number | null) {
        const rest = pitch * R_MAX;
        const amp = pitch * (R_MAX - WAVE_MIN);
        const band = pitch * 0.5;
        const cap = pitch * WAVE_MIN;
        const cs = bgPos.map(p => ({ x: p.x, y: p.y, r: rest }));
        if (t !== null) for (const k of ripples) {
            const age = t - k.t0, front = age * SPEED, fade = Math.exp(-age * DECAY);
            for (const c of cs) {
                const dist = Math.hypot(c.x - k.at.x, c.y - k.at.y);
                c.r = Math.max(c.r - amp * Math.exp(-(((dist - front) / band) ** 2)) * fade, cap);
            }
        }
        cs.forEach((c, i) => bgEls[i].setAttribute("r", String(c.r)));

        const pr = root.getBoundingClientRect();
        const mr = mark.getBoundingClientRect();
        const mp = mr.height / 4;
        const mx = mr.left - pr.left, my = mr.top - pr.top;
        const uSpeed = SPEED / mp;
        const uAmp = R_MAX - WAVE_MIN;
        const uBand = 0.5;
        const uCap = WAVE_MIN;
        for (const gp of gpaths) {
            const xs = makeLattice(gp.cols, 0, 0, gp.cols);
            const ys = makeLattice(CHAR_ROWS, 0, 0, CHAR_ROWS);
            const local = makeLatticeCircles(xs, ys, R_MAX, 0);
            if (t !== null) for (const k of ripples) {
                const age = t - k.t0, front = age * uSpeed, fade = Math.exp(-age * DECAY);
                const kx = (k.at.x - mx - gp.x * mr.height) / mp;
                const ky = (k.at.y - my) / mp;
                for (const c of local) {
                    const dist = Math.hypot(c.x - kx, c.y - ky);
                    c.r = Math.max(c.r - uAmp * Math.exp(-(((dist - front) / uBand) ** 2)) * fade, uCap);
                }
            }
            const { valid, ds } = compileChar(spec[gp.ch], local);
            if (!valid) throw new Error("plate glyph failed to compile: " + gp.ch);
            gp.el.setAttribute("d", ds.join(" "));
        }
    }

    function frame(nowMs: number) {
        const t = nowMs / 1000;
        ripples = ripples.filter(k => t - k.t0 < LIFE);
        if (!ripples.length) { render(null); raf = 0; playing = false; return; }
        render(t);
        raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf) raf = requestAnimationFrame(frame); }
    function spawnAt(x: number, y: number) {
        ripples.push({ at: { x, y }, t0: performance.now() / 1000 });
        start();
    }
    function round() {
        if (playing) return;
        playing = true;
        const r = root.getBoundingClientRect();
        spawnAt(0.3 * r.width, 0.55 * r.height);
        setTimeout(() => {
            if (!playing) return;
            const rr = root.getBoundingClientRect();
            spawnAt(0.72 * rr.width, 0.5 * rr.height);
        }, animNum(root, "--ripple-echo") * 1000);
    }
    if (!opts.manual) root.addEventListener("mouseenter", round);
    window.addEventListener("resize", () => { ripples = []; layout(); });
    layout();
    return { spawnAt, round, layout };
}

// card convenience wrappers: one scripted round each, wired on mouseenter
export function obeseRound(root: HTMLElement) {
    const e = obeseEngine(root, obesePlateCells);
    root.addEventListener("mouseenter", () => e.round());
}
export function sloppyRipples(root: HTMLElement) {
    sloppyEngine(root);
}
