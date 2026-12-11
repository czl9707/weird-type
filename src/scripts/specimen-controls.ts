// Shared binding between the type playgrounds and the SpecimenPanel rail:
// range fields write into the state by data-k, presets assign by
// data-preset, and the Cell Hairline switch toggles the wall's
// data-hairline. Rendering and the state shape stay with each playground.
export const SPEC_PRESETS = {
    uniform: { col: 0, row: 0 },
    lb: { col: -100, row: 100 },
    rt: { col: 100, row: -100 },
} as const;

export function bindSpecimenControls<S extends Record<string, number>>(
    root: HTMLElement,
    glyphs: HTMLElement,
    state: S,
    render: () => void,
): void {
    for (const input of root.querySelectorAll<HTMLInputElement>('input[type="range"][data-k]')) {
        input.addEventListener("input", () => {
            Object.assign(state, { [input.dataset.k as string]: Number(input.value) });
            render();
        });
    }
    for (const btn of root.querySelectorAll<HTMLButtonElement>("[data-preset]")) {
        btn.addEventListener("click", () => {
            Object.assign(state, SPEC_PRESETS[btn.dataset.preset as keyof typeof SPEC_PRESETS]);
            syncSpecimenInputs(root, state);
            render();
        });
    }
    const hlSwitch = root.querySelector<HTMLInputElement>('[data-k="hl"]')!;
    hlSwitch.addEventListener("change", () => {
        glyphs.dataset.hairline = hlSwitch.checked ? "on" : "off";
    });
}

export function syncSpecimenInputs<S extends Record<string, number>>(root: HTMLElement, state: S): void {
    for (const [k, v] of Object.entries(state)) {
        const input = root.querySelector<HTMLInputElement>(`[data-k="${k}"]`);
        if (input) input.value = String(v);
    }
}
