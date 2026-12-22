import rss from '@astrojs/rss';
import { loadAllSchemes, loadUpdates } from '../lib/catalog.mjs';

export async function GET(context) {
  const [schemes, updates] = await Promise.all([loadAllSchemes(), loadUpdates()]);
  const site = context.site || 'https://yojanasetu.pages.dev';

  const items = [
    ...updates.slice(0, 15).map((u) => ({
      title: u.titleHi,
      pubDate: new Date(u.publishedAt),
      description: u.summaryHi,
      link: u.schemeSlug ? `/yojana/${u.schemeSlug}/` : '/updates/'
    })),
    ...schemes.slice(0, 20).map((s) => ({
      title: s.titleHi,
      pubDate: new Date(s.updatedAt),
      description: s.summaryHi,
      link: `/yojana/${s.slug}/`
    }))
  ];

  return rss({
    title: 'योजनासेतु (YojanaSetu) — सरकारी योजना ताज़ा हिंदी फ़ीड',
    description: 'भारत की केंद्रीय और सभी राज्यों की सरकारी योजनाओं के ताज़ा अपडेट और सरल हिंदी गाइड।',
    site,
    items,
    customData: '<language>hi-in</language>'
  });
}
