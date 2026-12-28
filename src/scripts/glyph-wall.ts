// Glyph-wall layout shared by the type playgrounds: cells on real gap tracks
// (same 0.6rem gap as the plates). Every gap reads as two full-span rules,
// built as i.WallRule elements the host CSS styles as i.RuleV / i.RuleH.
export const WALL_GAP_REM = 0.6;

export interface WallOptions {
    split: HTMLElement;
    glyphs: HTMLElement;
    cells: HTMLElement[];
    cellPx: number;
    panelMinRem: number;
    // matches SM_QUERY (specimen-rail.ts): the breakpoint where the panel
    // stacks above the preview and stops taking a fixed slice
    vertical: MediaQueryList;
}

export function layoutGlyphWall(o: WallOptions): void {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const gap = rem * WALL_GAP_REM;
    const available = Math.max(
        o.cellPx,
        o.vertical.matches ? o.split.clientWidth : o.split.clientWidth - o.panelMinRem * rem,
    );
    const cell = Math.min(o.cellPx, available);
    const cols = Math.max(1, Math.floor((available + gap) / (cell + gap)));
    const rows = Math.ceil(o.cells.length / cols);
    // pads sit a gap track off each wall edge, hence (cols + 1) gaps in the
    // budget
    const pad = o.vertical.matches
        ? Math.max(0, (o.split.clientWidth - (cols * cell + (cols + 1) * gap)) / 2)
        : 0;
    const tracks = Array(cols).fill(`${cell}px`);
    if (pad > 0) {
        tracks.unshift(`${pad}px`);
        tracks.push(`${pad}px`);
    }
    // joined explicitly — repeat(0, ...) is invalid CSS
    const gapTrack = `${WALL_GAP_REM}rem`;
    o.glyphs.style.gridTemplateColumns = tracks.join(` ${gapTrack} `);
    o.glyphs.style.gridTemplateRows = Array(rows).fill("auto").join(` ${gapTrack} `);
    // with pads, tracks 1 / -1 are the pads; cells start at track 3
    const colBase = pad > 0 ? 3 : 1;
    o.cells.forEach((c, i) => {
        c.style.gridRow = String(2 * Math.floor(i / cols) + 1);
        c.style.gridColumn = String(colBase + 2 * (i % cols));
    });
    for (const r of o.glyphs.querySelectorAll("i.WallRule")) r.remove();
    if (pad > 0) {
        // flank gaps get both rules too: their right-side rules are the first
        // cell track and the right pad track
        for (const col of [2, 3, 2 * cols + 2, 2 * cols + 3]) {
            o.glyphs.appendChild(wallRule("RuleV", "1 / -1", String(col)));
        }
    }
    for (let g = 1; g < cols; g++) {
        for (const col of [colBase + 2 * g - 1, colBase + 2 * g]) {
            o.glyphs.appendChild(wallRule("RuleV", "1 / -1", String(col)));
        }
    }
    for (let g = 1; g < rows; g++) {
        for (const row of [2 * g, 2 * g + 1]) {
            o.glyphs.appendChild(wallRule("RuleH", String(row), "1 / -1"));
        }
    }
}

function wallRule(kind: string, gridRow: string, gridColumn: string): HTMLElement {
    const r = document.createElement("i");
    r.className = `WallRule ${kind}`;
    r.style.gridRow = gridRow;
    r.style.gridColumn = gridColumn;
    return r;
}
