// @ts-check

import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
    site: 'https://weird-type.kiyo-n-zane.com',
    integrations: [react()],
    trailingSlash: 'never',
    compressHTML: true,

    vite: {
        optimizeDeps: { include: ['../src/type/obese/work/render.js'] },
    },

    fonts: [{
        provider: fontProviders.fontsource(),
        name: 'Red Hat Mono',
        cssVariable: '--font-mono',
        formats: ['woff'],
        weights: [400, 500, 600, 700],
    }],
});
