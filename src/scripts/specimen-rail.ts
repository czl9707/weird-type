// The one proportion knob for every type page: GlyphSpecimenLayout sets the
// rail's CSS min-width from this constant and each wall script measures it.
export const RAIL_MIN_REM = 24;

// The wall scripts' stacking breakpoint, JS side of the one decision whose CSS
// side is the --smaller-than-sm custom media in global.css. Both must move
// together: below it the panel stacks above the wall and stops taking a slice.
export const SM_QUERY = "(max-width: 720px)";
