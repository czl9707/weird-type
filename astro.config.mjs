// @ts-check

import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
    site: 'https://weird-type.kiyo-n-zane.com',
    integrations: [react()],
    trailingSlash: 'never',
    compressHTML: true,

    vite: {
        // clipper-lib is CJS without an ESM entry: without prebundling Vite
        // serves it through its raw-CJS shim, where its sweep silently returns
        // empty results; the esbuild prebundle is correct
        optimizeDeps: { include: ['../src/type/obese/work/render.js', 'clipper-lib'] },
    },

    fonts: [{
        provider: fontProviders.fontsource(),
        name: 'Red Hat Mono',
        cssVariable: '--font-mono',
        formats: ['woff'],
        weights: [400, 500, 600, 700],
    }],
});
