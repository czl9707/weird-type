import { renderChar } from "@/type/obese/work/render.ts";
import { HEIGHT, MARK, MARK_CHAR } from "@/type/obese/work/constants.ts";

const mark = renderChar(MARK_CHAR, MARK);

export function GET() {
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${mark.advance} ${HEIGHT}"><style>path{fill:#fcecec}@media (prefers-color-scheme:light){path{fill:#212529}}</style><path d="${mark.d}"/></svg>`;
    return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
}
