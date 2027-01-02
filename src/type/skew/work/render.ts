import { glyphD, type RadiusMode } from "./engine.ts";
import { buildAxes, skewTaper } from "./grid.ts";
import { SIZE } from "./constants.ts";
import spec from "./spec.json";

export interface SkewTune {
    size?: number;
    a?: number;
    b?: number;
    radiusMode?: RadiusMode;
    radiusSize?: number;
    carveWidth?: number;
}

export interface CharRender {
    d: string;
    advance: number;
    fillRule: "nonzero" | "evenodd";
}

export function renderChar(ch: string, tune: SkewTune = {}): CharRender {
    const { size = SIZE, a = 1, b = 1, radiusMode = "arc", radiusSize = 0.75, carveWidth = 20 } = tune;
    return {
        d: glyphD(spec.chars[ch], { size, axes: buildAxes(size, a, b) }, { skewA: 1, skewB: 1, radiusSize, carveWidth, radiusMode, taper: skewTaper(size, a, b) ?? undefined }),
        advance: size,
        fillRule: "nonzero",
    };
}
