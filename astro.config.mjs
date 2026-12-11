// @ts-check

import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
    site: 'https://weird-type.kiyo-n-zane.com',
    integrations: [react()],
    trailingSlash: 'never',
    compressHTML: true,
});
