import { bindCard as obese } from "./obese/work/api.ts";
import { bindCard as skew } from "./skew/work/api.ts";
import { bindCard as sloppy } from "./sloppy/work/api.ts";

export interface FaceMeta {
    id: string;
    word: string;
    name: string;
    href: string;
    gif: string;
    tagline: string;
}

export const FACES: FaceMeta[] = [
    { id: "obese", word: "Obese", name: "OBESE", href: "/type/obese", gif: "/obese-preview.gif", tagline: "parametric block grid" },
    { id: "skew", word: "Skewed", name: "SKEW", href: "/type/skew", gif: "/skew-preview.gif", tagline: "carved skewed lattice" },
    { id: "sloppy", word: "Sloppy", name: "SLOPPY", href: "/type/sloppy", gif: "/sloppy-preview.gif", tagline: "wobbling hand ink" },
];

const BINDERS: Record<string, (plate: HTMLElement) => () => void> = { obese, skew, sloppy };

export function bindCardScene(tile: HTMLElement, plate: HTMLElement): void {
    tile.addEventListener("mouseenter", BINDERS[tile.dataset.face!]!(plate));
}
