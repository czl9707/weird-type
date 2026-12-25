import { sloppyFaviconSvg } from "@/type/sloppy/work/favicon.ts";

export function GET() {
    return new Response(sloppyFaviconSvg(), { headers: { "Content-Type": "image/svg+xml" } });
}
