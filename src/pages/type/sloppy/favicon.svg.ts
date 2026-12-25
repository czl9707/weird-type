import { extentOf, CHAR_ROWS } from "@/type/sloppy/work/render.ts";
import { sloppyFaviconD } from "@/type/sloppy/work/ssr.ts";
import spec from "@/type/sloppy/work/spec.json";

// the O at the hero's rest radius
export function GET() {
    const sloppySpec = spec as Record<string, any>;
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${extentOf(sloppySpec["O"])} ${CHAR_ROWS}"><style>path{fill:#e6dbce}@media (prefers-color-scheme:light){path{fill:#212529}}</style><path d="${sloppyFaviconD("O")}" fill-rule="evenodd"/></svg>`;
    return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
}
