/* Deimos-style paper grain: a seeded canvas of subtle dark speckle, exposed
   to CSS as --paper-texture and composited by the body::after overlay in
   global.css (multiply on light, inverted screen on dark). */
const mulberry32 = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let state = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    state = (state + Math.imul(state ^ (state >>> 7), 61 | state)) ^ state;
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
};

const root = document.documentElement;
const scale = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
const size = Math.round(512 * scale);
const canvas = document.createElement("canvas");
canvas.width = size;
canvas.height = size;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("paper grain: 2d context unavailable");
const random = mulberry32(1 + Math.floor(0x80000000 * Math.random()));
const image = ctx.createImageData(size, size);
for (let i = 0; i < size * size; i++) {
    const shade = Math.round(255 * (1 - ((random() + random()) / 2) * 0.07));
    image.data.set([shade, shade, shade, 255], 4 * i);
}
ctx.putImageData(image, 0, 0);
canvas.toBlob((blob) => {
    if (!blob) throw new Error("paper grain: blob encode failed");
    root.style.setProperty("--paper-texture", `url("${URL.createObjectURL(blob)}")`);
    root.style.setProperty(
        "--paper-offset",
        `${Math.floor(512 * Math.random())}px ${Math.floor(512 * Math.random())}px`,
    );
}, "image/png");
