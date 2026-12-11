// The tuning-section rail's minimum width in rem — the single proportion
// knob for every type page. GlyphSpecimenLayout sets the rail's CSS min-width from
// this constant, and each wall script measures it, so changing it here
// re-proportions all types at once.
export const RAIL_MIN_REM = 24;

// The rail-stack breakpoint of the specimen layout — the width below which
// the rail stops sitting beside the wall and stacks above it. Custom media
// can't be read from JS, so the query derives from --breakpoint-sm in
// styles/global.css at call time and the two cannot drift apart.
export function railStackQuery(): string {
    const sm = getComputedStyle(document.body).getPropertyValue("--breakpoint-sm").trim();
    if (!sm.endsWith("px") || !Number.isFinite(parseFloat(sm))) {
        throw new Error('bad --breakpoint-sm: ' + JSON.stringify(sm));
    }
    return `(max-width: ${sm})`;
}
