// Wordmark layout for the plate card: the glyph run laid out in the height-1
// space the MarkLine svg ships — per-glyph char and x translate, so the
// ripple engine can address each path. sp = 0 packs glyph advances edge to
// edge, keeping the run on one shared lattice.
import { extentOf, CHAR_ROWS } from "../work/render.ts";
import { sloppyCharD } from "../work/ssr.ts";
import specJson from "../work/spec.json";

const spec = specJson as Record<string, any>;

export function markParts(text: string, SP = 0.1) {
  const GAP = 0.45;
  let x = 0;
  const glyphs: { ch: string; x: number }[] = [];
  for (const ch of text) {
    if (ch === " ") { x += GAP; continue; }
    const cols = extentOf(spec[ch]);
    glyphs.push({ ch, x });
    x += cols / CHAR_ROWS + SP;
  }
  return { glyphs, width: Math.max(x - SP, 0.01) };
}

export { sloppyCharD as glyphD };
