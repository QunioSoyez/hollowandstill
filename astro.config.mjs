// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://hollowandstill.store',

  // Plain static site: `astro build` writes everything to ./dist,
  // and the Cloudflare Worker serves that folder (see wrangler.jsonc).
  output: 'static',

  // Sitemap for search engines. Skip /store/ (it's a noindex redirect to the shop).
  integrations: [
    sitemap({
      filter: (page) => !/\/store\/?$/.test(page),
    }),
  ],
});