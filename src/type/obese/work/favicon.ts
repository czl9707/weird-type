'use strict';

import fs from "node:fs";

// the obese icon: the brand mark drawing in public/favicon.svg — one source
// for the site fallback link, the favicon endpoint and the home hero mark
const MARK_FILE = "public/favicon.svg";

export function obeseFaviconSvg(): string {
    return fs.readFileSync(MARK_FILE, "utf8");
}

export function obeseMarkSvg(): string {
    return fs.readFileSync(MARK_FILE, "utf8")
        .replace(/<style>[\s\S]*?<\/style>/, "")
        .replace("<svg ", '<svg class="MarkSvg" ')
        .replace(/fill="#[0-9a-f]+"/g, "")
        .replace("<path ", '<path class="MarkPath" ');
}
