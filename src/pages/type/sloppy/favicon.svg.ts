import { renderChar } from "@/type/sloppy/work/render.ts";
import { MARK, HEIGHT, MARK_CHAR } from "@/type/sloppy/work/constants.ts";

const mark = renderChar(MARK_CHAR, MARK);

export function GET() {
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${mark.advance} ${HEIGHT}"><style>path{fill:#e6dbce}@media (prefers-color-scheme:light){path{fill:#212529}}</style><path d="${mark.d}" fill-rule="${mark.fillRule}"/></svg>`;
    return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
}
