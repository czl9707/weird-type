import { extentOf, CHAR_ROWS } from "@/type/sloppy/work/render.ts";
import { sloppyFaviconD } from "@/type/sloppy/work/ssr.ts";
import specJson from "@/type/sloppy/work/spec.json";

const spec = specJson as Record<string, any>;

export function sloppyMarkSvg(): string {
    return `<svg class="MarkSvg" viewBox="0 0 ${extentOf(spec["O"])} ${CHAR_ROWS}"><path d="${sloppyFaviconD("O")}" fill-rule="evenodd"/></svg>`;
}

export function GET() {
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${extentOf(spec["O"])} ${CHAR_ROWS}"><style>path{fill:#e6dbce}@media (prefers-color-scheme:light){path{fill:#212529}}</style><path d="${sloppyFaviconD("O")}" fill-rule="evenodd"/></svg>`;
    return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
}
