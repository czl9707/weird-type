import { skewGlyph } from "@/type/skew/work/ssr.ts";

// the O at the hero's rest pose
export function GET() {
    const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><style>path{fill:#dedad6}@media (prefers-color-scheme:light){path{fill:#212529}}</style><path d="${skewGlyph("O", { radiusMode: "arc" })}"/></svg>`;
    return new Response(body, { headers: { "Content-Type": "image/svg+xml" } });
}
