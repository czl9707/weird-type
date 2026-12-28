import { renderD } from "./render.ts";
import specJson from "./spec.json";
import { obeseProgression, obeseHairD } from "./scene.ts";

const spec = specJson as Record<string, any>;

const UNIFORM = spec.grids["uniform-grid"];

export function obeseGlyphD(ch: string): string {
    return renderD(spec.chars[ch], UNIFORM.x, UNIFORM.y);
}

export function obesePose(ch: string, qx: number, qy: number, xMax: number): { d: string; hair: string } {
    const ux = obeseProgression(qx, 600, xMax);
    const uy = obeseProgression(-qy, 900, xMax);
    return { d: renderD(spec.chars[ch], ux, uy), hair: obeseHairD(ux, uy) };
}

export function obeseFieldOut(v: number): string {
    return v > 0 ? "+" + v : String(v);
}
