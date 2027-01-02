import { renderD } from "./engine.ts";
import { obeseProgression } from "./scene.ts";
import specJson from "./spec.json";

const spec = specJson as Record<string, any>;
const UNI = spec.grids["uniform-grid"];

export interface ObeseTune {
    qx?: number;
    qy?: number;
    xMax?: number;
}

export function renderChar(ch: string, tune: ObeseTune = {}) {
    const { qx = 0, qy = 0, xMax = 0 } = tune;
    const ux = obeseProgression(qx, UNI.x[UNI.x.length - 1], xMax);
    const uy = obeseProgression(-qy, UNI.y[UNI.y.length - 1], xMax);
    const at = (t: number[], v: number): number => {
        const i = Math.min(Math.floor(v), t.length - 2);
        const frac = v - i;
        return t[i] + frac * (t[i + 1] - t[i]);
    };
    return {
        d: renderD(spec.chars[ch], ux, uy),
        advance: Math.max(...spec.chars[ch].adds.map((a: any) => at(ux, a.rect.x1))),
        fillRule: "nonzero" as const,
    };
}
