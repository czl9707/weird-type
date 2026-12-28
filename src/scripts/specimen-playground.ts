// Controller shared by the type playgrounds: binds the SpecimenPanel's
// sliders, switches and presets to a per-type state object, repaints the
// panel outputs through the type's formatter, and lays out the glyph wall.
// The type contributes the render math and the field metadata; the panel
// contract (data-k / data-out / data-preset / "hl") lives here.
import { layoutGlyphWall } from "./glyph-wall.ts";
import { RAIL_MIN_REM, SM_QUERY } from "./specimen-rail.ts";

export interface PlaygroundOptions<S extends Record<string, number | boolean>> {
    root: HTMLElement;
    glyphs: HTMLElement;
    // wall cells in DOM order; required unless the type lays its own wall out
    // (then it passes relayout and keeps its own geometry)
    cells?: HTMLElement[];
    cellPx?: number;
    fields: readonly string[];
    presets: Record<string, Partial<S>>;
    formatOut: (key: string, value: number) => string;
    initial: S;
    render: (state: S) => void;
    // extra switches beyond the built-in "hl" hairline toggle; mutating state
    // here is enough — the controller repaints afterwards
    switches?: Record<string, (checked: boolean, state: S) => void>;
    // types with a custom wall: called on resize/breakpoint change and once
    // before the initial render
    relayout?: () => void;
    // also re-layout on window resize (walls measured in absolute px)
    observeWindow?: boolean;
}

export function bindSpecimenPlayground<S extends Record<string, number | boolean>>(o: PlaygroundOptions<S>): void {
    const split = o.root.querySelector<HTMLElement>(".GlyphSpecimenLayoutBody")!;
    const state = { ...o.initial };
    const vertical = matchMedia(SM_QUERY);

    function repaint() {
        for (const k of o.fields) {
            const out = o.root.querySelector<HTMLOutputElement>(`[data-out="${k}"]`);
            if (out) out.textContent = o.formatOut(k, state[k] as number);
        }
        o.render(state);
    }

    function relayout() {
        if (o.relayout) {
            o.relayout();
        } else {
            layoutGlyphWall({
                split,
                glyphs: o.glyphs,
                cells: o.cells!,
                cellPx: o.cellPx!,
                panelMinRem: RAIL_MIN_REM,
                vertical,
            });
        }
        // the repaint covers custom walls whose re-layout drops static drawing
        // (dummy knobs, band rules); the render call is what redraws them
        repaint();
    }
    new ResizeObserver(relayout).observe(split);
    vertical.addEventListener("change", relayout);
    if (o.observeWindow) window.addEventListener("resize", relayout);
    relayout();

    const hl = o.root.querySelector<HTMLInputElement>('[data-k="hl"]');
    hl?.addEventListener("change", () => {
        o.glyphs.dataset.hairline = hl.checked ? "on" : "off";
    });
    for (const [k, bind] of Object.entries(o.switches ?? {})) {
        const input = o.root.querySelector<HTMLInputElement>(`[data-k="${k}"]`);
        input?.addEventListener("change", () => {
            bind(input.checked, state);
            repaint();
        });
    }

    for (const input of o.root.querySelectorAll<HTMLInputElement>('input[type="range"][data-k]')) {
        input.addEventListener("input", () => {
            (state as Record<string, number | boolean>)[input.dataset.k as string] = Number(input.value);
            repaint();
        });
    }
    for (const btn of o.root.querySelectorAll<HTMLButtonElement>("[data-preset]")) {
        btn.addEventListener("click", () => {
            Object.assign(state, o.presets[btn.dataset.preset!]);
            syncInputs();
            repaint();
        });
    }

    // preset clicks move values programmatically, which fires no event; the
    // dispatched one repaints the panel's slider fill through its own listener
    function syncInputs() {
        for (const k of o.fields) {
            const input = o.root.querySelector<HTMLInputElement>(`input[type="range"][data-k="${k}"]`);
            if (input) {
                input.value = String(state[k]);
                input.dispatchEvent(new Event("input"));
            }
        }
    }

    relayout();
}
