import { skewFaviconSvg } from "@/type/skew/work/favicon.ts";

export function GET() {
    return new Response(skewFaviconSvg(), { headers: { "Content-Type": "image/svg+xml" } });
}
