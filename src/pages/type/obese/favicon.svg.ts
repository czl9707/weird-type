import { obeseFaviconSvg } from "@/type/obese/work/favicon.ts";

export function GET() {
    return new Response(obeseFaviconSvg(), { headers: { "Content-Type": "image/svg+xml" } });
}
