import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const siteUrl = process.env.SITE_URL || 'https://yojana-setu.basantibai270.workers.dev';

export default defineConfig({
  site: siteUrl,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: 'hi',
        locales: {
          hi: 'hi-IN'
        }
      }
    })
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});
