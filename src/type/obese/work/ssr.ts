// Server-side glyph rendering for the obese face: rest-state ink for the
// plate cells and single chars for inline text runs. The type page and the
// home card both consume these — one compile path per shape. The client
// engine lives in scene.ts.
import { renderSvg } from "./render.ts";
import specJson from "./spec.json";
import { obeseProgression, obeseHairD } from "./scene.ts";

const spec = specJson as Record<string, any>;

const UNIFORM = spec.grids["uniform-grid"];

// ink path of one char on the uniform reference grid
export function obeseGlyphD(ch: string): string {
    return renderSvg(spec.chars[ch], UNIFORM.x, UNIFORM.y).match(/ d="([^"]+)"/)![1];
}

// Glyph ink + interior hairlines at a deflected pose — the SSR rest state
// and the client engine's apply() share this one path.
export function obesePose(ch: string, qx: number, qy: number, xMax: number): { d: string; hair: string } {
    const ux = obeseProgression(qx, 600, xMax);
    const uy = obeseProgression(-qy, 900, xMax);
    const d = renderSvg(spec.chars[ch], ux, uy).match(/ d="([^"]+)"/)![1];
    return { d, hair: obeseHairD(ux, uy) };
}
