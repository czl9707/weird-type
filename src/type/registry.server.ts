import { FACES, type FaceMeta } from "./registry.client.ts";
import { renderChar } from "./obese/work/render.ts";
import { GAP as OBESE_GAP, HEIGHT as OBESE_HEIGHT, MARK as OBESE_MARK, MARK_CHAR as OBESE_MARK_CHAR } from "./obese/work/constants.ts";
import { renderChar as skewChar } from "./skew/work/render.ts";
import { SIZE as SKEW_SIZE, GAP as SKEW_GAP, MARK as SKEW_MARK, MARK_CHAR as SKEW_MARK_CHAR } from "./skew/work/constants.ts";
import { renderChar as sloppyChar } from "./sloppy/work/render.ts";
import { MARK as SLOPPY_MARK, GAP as SLOPPY_GAP, HEIGHT as SLOPPY_HEIGHT, MARK_CHAR as SLOPPY_MARK_CHAR } from "./sloppy/work/constants.ts";

export interface CharRender {
    d: string;
    advance: number;
    fillRule: "nonzero" | "evenodd";
}

export interface HomeType extends FaceMeta {
    char(ch: string): CharRender;
    mark: CharRender;
    markBox: [number, number];
    gap: number;
    height: number;
}

function face(id: string): FaceMeta {
    const f = FACES.find((f) => f.id === id);
    if (!f) throw new Error(`unknown face: ${id}`);
    return f;
}

const obeseO = renderChar(OBESE_MARK_CHAR, OBESE_MARK);
const sloppyO = sloppyChar(SLOPPY_MARK_CHAR, SLOPPY_MARK);

export const HOME_TYPES: HomeType[] = [
    { ...face("obese"), char: (ch) => renderChar(ch), mark: obeseO, markBox: [obeseO.advance, OBESE_HEIGHT], gap: OBESE_GAP, height: OBESE_HEIGHT },
    { ...face("skew"), char: (ch) => skewChar(ch), mark: skewChar(SKEW_MARK_CHAR, SKEW_MARK), markBox: [SKEW_SIZE, SKEW_SIZE], gap: SKEW_GAP, height: SKEW_SIZE },
    { ...face("sloppy"), char: (ch) => sloppyChar(ch), mark: sloppyO, markBox: [sloppyO.advance, SLOPPY_HEIGHT], gap: SLOPPY_GAP, height: SLOPPY_HEIGHT },
];
