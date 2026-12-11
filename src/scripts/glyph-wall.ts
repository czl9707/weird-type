// Responsive glyph-wall layout shared by the type playgrounds: fixed-size
// cells on real gap tracks (--gap-track, same as the plates), column count
// following the space left of a panel (desktop) or centering with pad tracks
// (mobile). Every gap reads as two full-span rules, one per side, built as
// i.WallRule elements the host CSS styles as i.RuleV / i.RuleH.
export interface WallOptions {
    split: HTMLElement;
    glyphs: HTMLElement;
    cells: HTMLElement[];
    cellPx: number;
    panelMinRem: number;
    // matches the rail-stack breakpoint (railStackQuery in
    // src/scripts/specimen-rail.ts), where the panel stacks above the
    // preview and no longer takes a fixed slice
    vertical: MediaQueryList;
}

export function layoutGlyphWall(o: WallOptions): void {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // the gap width is owned by --gap-track in styles/global.css; the rem
    // spelling is converted here for the cols arithmetic
    const rawGap = getComputedStyle(document.body).getPropertyValue("--gap-track").trim();
    if (!rawGap.endsWith("rem") || !Number.isFinite(parseFloat(rawGap))) {
        throw new Error('bad --gap-track: ' + JSON.stringify(rawGap));
    }
    const gap = parseFloat(rawGap) * rem;
    const available = Math.max(
        o.cellPx,
        o.vertical.matches ? o.split.clientWidth : o.split.clientWidth - o.panelMinRem * rem,
    );
    const cell = Math.min(o.cellPx, available);
    const cols = Math.max(1, Math.floor((available + gap) / (cell + gap)));
    const rows = Math.ceil(o.cells.length / cols);
    // the pads sit a gap track off each wall edge, so the budget for the
    // pads themselves is width minus wall minus those two gaps
    const pad = o.vertical.matches
        ? Math.max(0, (o.split.clientWidth - (cols * cell + (cols + 1) * gap)) / 2)
        : 0;
    const tracks = Array(cols).fill(`${cell}px`);
    if (pad > 0) {
        tracks.unshift(`${pad}px`);
        tracks.push(`${pad}px`);
    }
    // track lists joined explicitly — repeat(0, ...) is invalid CSS at 1 column
    o.glyphs.style.gridTemplateColumns = tracks.join(" var(--gap-track) ");
    o.glyphs.style.gridTemplateRows = Array(rows).fill("auto").join(" var(--gap-track) ");
    // with padding, tracks 1 / -1 are the pads and 2 / 2*cols+2 the gap
    // rules flanking them
    const colBase = pad > 0 ? 3 : 1;
    o.cells.forEach((c, i) => {
        c.style.gridRow = String(2 * Math.floor(i / cols) + 1);
        c.style.gridColumn = String(colBase + 2 * (i % cols));
    });
    for (const r of o.glyphs.querySelectorAll("i.WallRule")) r.remove();
    if (pad > 0) {
        // every gap is two rules, one per side — the flank gaps are no
        // exception: their right-side rules are the first cell track and
        // the right pad track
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
