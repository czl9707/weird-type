import { renderChar } from "@/type/skew/work/render.ts";
import { SIZE, MARK, MARK_CHAR } from "@/type/skew/work/constants.ts";

const REST_O_D = renderChar(MARK_CHAR, MARK).d;

export function GET() {
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}"><style>path{fill:#dedad6}@media (prefers-color-scheme:light){path{fill:#212529}}</style><path d="${REST_O_D}"/></svg>`;
    return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
}
