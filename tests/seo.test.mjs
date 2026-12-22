import { describe, it, expect } from 'vitest';
import { buildSchemeJsonLd, buildBreadcrumbJsonLd } from '../src/lib/seo.mjs';

const sampleScheme = {
  slug: 'pm-kisan-samman-nidhi',
  titleHi: 'प्रधानमंत्री किसान सम्मान निधि योजना (PM-KISAN)',
  shortTitleHi: 'पीएम किसान सम्मान निधि',
  summaryHi: 'पात्र किसान परिवारों को हर साल ₹6,000 की आर्थिक सहायता।',
  category: 'kisan',
  stateSlug: 'central',
  beneficiaries: ['kisan'],
  status: 'active',
  benefitHighlightHi: '₹6,000 प्रति वर्ष (3 किस्तों में)',
  publishedAt: '2026-01-10',
  updatedAt: '2026-12-20',
  lastVerifiedAt: '2026-12-20',
  officialUrl: 'https://pmkisan.gov.in/',
  sourceNameHi: 'कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार',
  image: '/images/cat-kisan.jpg',
  overviewHi: 'पीएम किसान योजना छोटे और सीमांत किसानों को सीधा बैंक सहायता देती है।',
  benefitsTable: [{ labelHi: 'सालाना सहायता', valueHi: '₹6,000' }],
  eligibilityHi: ['भारतीय नागरिक किसान परिवार'],
  notEligibleHi: ['संवैधानिक पद धारक'],
  documentsHi: ['आधार कार्ड', 'बैंक पासबुक', 'भूमि अभिलेख'],
  applyStepsHi: ['pmkisan.gov.in खोलें', 'New Farmer Registration चुनें', 'आधार से ई-केवाईसी पूरा करें'],
  faqs: [
    { q: 'पैसा कब आता है?', a: 'हर 4 महीने में ₹2,000 की किस्त डीबीटी से आती है।' },
    { q: 'ई-केवाईसी जरूरी है क्या?', a: 'हाँ, बिना ई-केवाईसी के किस्त रुक सकती है।' }
  ],
  featured: true
};

describe('SEO JSON-LD builders', () => {
  it('builds Article, GovernmentService, and FAQPage structured data for a scheme', () => {
    const graph = buildSchemeJsonLd(sampleScheme, 'https://yojanasetu.pages.dev');
    expect(graph['@context']).toBe('https://schema.org');
    expect(Array.isArray(graph['@graph'])).toBe(true);

    const types = graph['@graph'].map((node) => node['@type']);
    expect(types).toContain('Article');
    expect(types).toContain('GovernmentService');
    expect(types).toContain('FAQPage');

    const faq = graph['@graph'].find((n) => n['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(2);
    expect(faq.mainEntity[0].acceptedAnswer.text).toContain('₹2,000');

    const gov = graph['@graph'].find((n) => n['@type'] === 'GovernmentService');
    expect(gov.url).toBe('https://pmkisan.gov.in/');
  });

  it('builds valid BreadcrumbList schema with absolute URLs', () => {
    const crumbs = buildBreadcrumbJsonLd(
      [
        { name: 'होम', path: '/' },
        { name: 'योजनाएं', path: '/yojana/' },
        { name: 'पीएम किसान', path: '/yojana/pm-kisan-samman-nidhi/' }
      ],
      'https://yojanasetu.pages.dev'
    );
    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs.itemListElement).toHaveLength(3);
    expect(crumbs.itemListElement[2].position).toBe(3);
    expect(crumbs.itemListElement[2].item).toBe('https://yojanasetu.pages.dev/yojana/pm-kisan-samman-nidhi/');
  });
});
