// @ts-check
import { defineConfig } from 'astro/config';

import mdx from '@astrojs/mdx';

export default defineConfig({
  build: {
    inlineStylesheets: 'always',
  },

  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false, // both themes as variables; global.css picks one
    },
  },

  integrations: [mdx()],
});