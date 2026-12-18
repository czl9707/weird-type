import { renderSvg } from "./render.ts";
import specJson from "./spec.json";
import { obeseProgression, obeseHairD } from "./scene.ts";

const spec = specJson as Record<string, any>;

const UNIFORM = spec.grids["uniform-grid"];

export function obeseGlyphD(ch: string): string {
    return renderSvg(spec.chars[ch], UNIFORM.x, UNIFORM.y).match(/ d="([^"]+)"/)![1];
}

export function obesePose(ch: string, qx: number, qy: number, xMax: number): { d: string; hair: string } {
    const ux = obeseProgression(qx, 600, xMax);
    const uy = obeseProgression(-qy, 900, xMax);
    const d = renderSvg(spec.chars[ch], ux, uy).match(/ d="([^"]+)"/)![1];
    return { d, hair: obeseHairD(ux, uy) };
}
