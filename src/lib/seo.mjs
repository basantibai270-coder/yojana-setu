const HINDI_MONTHS = [
  'जनवरी',
  'फरवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर'
];

export function formatHindiDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const [, year, monthStr, dayStr] = match;
  const monthIdx = Number(monthStr) - 1;
  const day = Number(dayStr);
  const monthName = HINDI_MONTHS[monthIdx];
  if (!monthName) return isoDate;
  return `${day} ${monthName} ${year}`;
}

function normalizeOrigin(siteUrl) {
  return String(siteUrl || 'https://yojanasetu.pages.dev').replace(/\/+$/, '');
}

export function toAbsoluteUrl(pathOrUrl, siteUrl) {
  const base = normalizeOrigin(siteUrl);
  if (String(pathOrUrl).startsWith('https://') || String(pathOrUrl).startsWith('http://')) {
    return pathOrUrl;
  }
  const cleanPath = String(pathOrUrl).startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${cleanPath}`;
}

export function buildWebsiteJsonLd(siteUrl) {
  const base = normalizeOrigin(siteUrl);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: 'योजनासेतु (YojanaSetu)',
        url: `${base}/`,
        logo: `${base}/images/og-default.jpg`,
        description:
          'भारत की केंद्रीय और सभी 28 राज्यों व 8 केंद्र शासित प्रदेशों की सरकारी योजनाओं की सरल, विश्वसनीय हिंदी जानकारी।'
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        name: 'योजनासेतु — सरकारी योजना हिंदी पोर्टल',
        url: `${base}/`,
        inLanguage: 'hi-IN',
        publisher: { '@id': `${base}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${base}/yojana/?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      }
    ]
  };
}

export function buildBreadcrumbJsonLd(items, siteUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path, siteUrl)
    }))
  };
}

export function buildSchemeJsonLd(scheme, siteUrl) {
  const base = normalizeOrigin(siteUrl);
  const pageUrl = `${base}/yojana/${scheme.slug}/`;
  const imageUrl = toAbsoluteUrl(scheme.image || '/images/og-default.jpg', base);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        mainEntityOfPage: pageUrl,
        headline: scheme.titleHi,
        description: scheme.summaryHi,
        image: [imageUrl],
        inLanguage: 'hi-IN',
        datePublished: scheme.publishedAt,
        dateModified: scheme.updatedAt,
        author: {
          '@type': 'Organization',
          name: 'योजनासेतु संपादकीय टीम'
        },
        publisher: {
          '@type': 'Organization',
          name: 'योजनासेतु (YojanaSetu)',
          logo: {
            '@type': 'ImageObject',
            url: `${base}/images/og-default.jpg`
          }
        }
      },
      {
        '@type': 'GovernmentService',
        name: scheme.titleHi,
        serviceType: scheme.category,
        description: scheme.summaryHi,
        url: scheme.officialUrl,
        provider: {
          '@type': 'GovernmentOrganization',
          name: scheme.sourceNameHi
        },
        areaServed: {
          '@type': 'Country',
          name: 'India'
        }
      },
      {
        '@type': 'FAQPage',
        mainEntity: (scheme.faqs || []).map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a
          }
        }))
      }
    ]
  };
}
