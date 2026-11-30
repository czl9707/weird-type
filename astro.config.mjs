// @ts-check

import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
    integrations: [react()],
    trailingSlash: 'always',
    compressHTML: true,

    vite: {
        // obese-type-core is a symlink to ../work; resolve through the
        // node_modules path so Vite applies its CommonJS interop to it
        resolve: { preserveSymlinks: true },
        optimizeDeps: { include: ['obese-type-core'] },
        // render.js reads a Node debug env var; replace it statically so the
        // browser bundle never evaluates an identifier it does not have
        define: { 'process.env.DEBUG_XS': 'false' },
    },

    fonts: [{
        provider: fontProviders.fontsource(),
        name: 'Red Hat Mono',
        cssVariable: '--font-mono',
        formats: ['woff'],
        weights: [400, 500, 600, 700],
    }],
});
