import specJson from "./spec.json";

const spec = specJson as Record<string, any>;
const UNI = spec.grids["uniform-grid"];

export const GAP = UNI.x[1] * 0.5;
export const HEIGHT = UNI.y[UNI.y.length - 1];
export const RADII = { S: 30, L: 100 };
export const MARK_CHAR = "A";
export const MARK = { qx: 1, qy: 1, xMax: 40 };
