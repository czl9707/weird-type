export const GAP = 0.2;
export const HEIGHT = 4;
export const FILL_RULE = "evenodd" as const;

export interface SloppyTune {
    colOff?: number;
    colWarp?: number;
    rowOff?: number;
    rowWarp?: number;
    factor?: number;
    emphasis?: number;
}

export const MARK_CHAR = "A";
export const MARK: SloppyTune = { colOff: -1, colWarp: 1, rowOff: 1, rowWarp: 1, factor: 0.4 };
