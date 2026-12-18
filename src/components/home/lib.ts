// Glyph plumbing for the home index: adapts each typeface's renderer to one
// uniform glyph() so the hero and the plate cards stay renderer-agnostic.
import { renderSvg } from "@/type/obese/work/render.ts";
import obeseSpec from "@/type/obese/work/spec.json";
import {
  makeLattice, makeLatticeCircles, compileChar, extentOf, CHAR_ROWS, R_MAX,
} from "@/type/sloppy/work/render.ts";
import sloppySpec from "@/type/sloppy/work/spec.json";

export interface TfMeta {
  id: string;
  name: string;
  tagline: string;
  href: string;
  metrics: string;
}

export const TYPEFACES: TfMeta[] = [
  { id: "obese", name: "OBESE", tagline: "Parametric blocky letterforms on a 5×5 grid", href: "/type/obese", metrics: "36 GLYPHS · 600×900 · S 30 L 100" },
  { id: "sloppy", name: "SLOPPY", tagline: "Coffee sloshed over a circle grid", href: "/type/sloppy", metrics: "36 GLYPHS · 4×4 CIRCLE LATTICE" },
];

interface Glyph { d: string; w: number; h: number; evenodd?: boolean }

function obeseGlyph(ch: string): Glyph {
  const chars = obeseSpec.chars as Record<string, any>;
  const G = (obeseSpec.grids as Record<string, any>)["uniform-grid"];
  const d = renderSvg(chars[ch], G.x, G.y).match(/ d="([^"]+)"/)![1];
  return { d, w: 600, h: 900 };
}

// Deflected obese lattices — the same quadratic progression the reactive
// grid drives: o in [-1, 1] bunches the five cells toward the start (o < 0)
// or the end (o > 0) of the axis. Pose coordinates (qx, qy): qx < 0 is
// left-heavy, qy < 0 bottom-heavy (the y flip happens here, in the uy call).
export function obeseProg(o: number, total: number): number[] {
  const N = 150;
  const X_MAX = 30;
  const step = X_MAX * Math.abs(o);
  let w = [0, 1, 2, 3, 4].map((i) => Math.pow(N + i * step, 2));
  if (o < 0) w = w.reverse();
  const sum = w.reduce((a, b) => a + b, 0);
  w = w.map((v) => (v * total) / sum);
  const b = [0];
  for (let i = 0; i < 4; i++) b.push(b[i] + w[i]);
  b.push(total);
  return b;
}

export function obeseHairD(ux: number[], uy: number[]): string {
  return ux.slice(1, -1).map((x) => `M${x} 0V900`).join("")
    + uy.slice(1, -1).map((y) => `M0 ${y}H600`).join("");
}

// Glyph ink + interior hairlines at a deflected pose — the server-rendered
// rest state and the engine's apply() share this one path.
export function obesePose(ch: string, qx: number, qy: number): { d: string; hair: string } {
  const chars = obeseSpec.chars as Record<string, any>;
  const ux = obeseProg(qx, 600);
  const uy = obeseProg(-qy, 900);
  const d = renderSvg(chars[ch], ux, uy).match(/ d="([^"]+)"/)![1];
  return { d, hair: obeseHairD(ux, uy) };
}

function sloppyGlyph(ch: string): Glyph {
  const charSpec = (sloppySpec as Record<string, any>)[ch];
  const cols = extentOf(charSpec);
  const xs = makeLattice(cols, 0, 0, cols);
  const ys = makeLattice(CHAR_ROWS, 0, 0, CHAR_ROWS);
  const circles = makeLatticeCircles(xs, ys, R_MAX, 0);
  const { valid, ds } = compileChar(charSpec, circles);
  if (!valid) throw new Error("sloppy glyph failed to compile: " + ch);
  return { d: ds.join(" "), w: cols, h: CHAR_ROWS, evenodd: true };
}

const renderers: Record<string, (ch: string) => Glyph> = {
  obese: obeseGlyph,
  sloppy: sloppyGlyph,
};

export function glyphD(tfId: string, ch: string): string {
  return glyph(tfId, ch).d;
}

// Glyphs of a text run in the height-1 space lineParts lays out: per-glyph
// char and translate, so animated re-renders can address each path. sp = 0
// packs glyph advances edge to edge, keeping the run on one shared lattice.
export function lineParts(tfId: string, text: string, SP = 0.1) {
  const GAP = 0.45;
  let x = 0;
  const glyphs: { ch: string; x: number }[] = [];
  for (const ch of text) {
    if (ch === " ") { x += GAP; continue; }
    const g = glyph(tfId, ch);
    glyphs.push({ ch, x });
    x += g.w / g.h + SP;
  }
  return { glyphs, width: Math.max(x - SP, 0.01) };
}

const cache = new Map<string, Glyph>();

function glyph(tfId: string, ch: string): Glyph {
  const key = tfId + ":" + ch;
  let g = cache.get(key);
  if (!g) {
    g = renderers[tfId](ch);
    cache.set(key, g);
  }
  return g;
}
