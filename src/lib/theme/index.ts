// Color tokens that components must reference as computed var() strings
// (Button's mask/blend math can't stay in plain CSS). styles/global.css owns
// the values; the names here exist so every reference is spelled one way —
// keep the two in sync when renaming a token.
type ColorToken = { background: string; foreground: string };

type VarNode<T> = T extends object ? { [K in keyof T]: VarNode<T[K]> } : string;

function objToVars<T extends object>(obj: T, path: string[] = []): VarNode<T> {
    return Object.fromEntries(
        Object.entries(obj).map(([key, value]) => [
            key,
            typeof value === "object"
                ? objToVars(value, [...path, key])
                : `var(--${[...path, key].join("-")})`,
        ])
    ) as VarNode<T>;
}

const themeVars = objToVars({
    color: {
        primary: { background: "", foreground: "" },
        secondary: { background: "", foreground: "" },
        accent: { background: "", foreground: "" },
    },
});

type ColorVariation = keyof (typeof themeVars)["color"];

export { themeVars, type ColorVariation };
