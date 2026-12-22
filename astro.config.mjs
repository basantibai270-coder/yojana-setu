import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const siteUrl = process.env.SITE_URL || 'https://yojanasetu.pages.dev';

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
