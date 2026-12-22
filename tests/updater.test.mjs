import { describe, it, expect } from 'vitest';
import { parseRssItems, stripHtmlToExcerpt } from '../scripts/lib/feed-parser.mjs';
import {
  isTrustedGovUrl,
  isRelevantSchemeItem,
  findDuplicateScheme,
  extractSlugFromTitle
} from '../scripts/lib/scheme-filter.mjs';
import {
  parseAndValidateGeminiScheme,
  extractGeminiResponseText,
  DEFAULT_GEMINI_MODEL
} from '../scripts/lib/gemini-writer.mjs';
import { runDailyUpdate } from '../scripts/daily-update.mjs';

describe('Feed Parser', () => {
  it('parses RSS items including CDATA titles, links, and pubDates', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0">
        <channel>
          <item>
            <title><![CDATA[पीएम किसान सम्मान निधि की नई किस्त जारी]]></title>
            <link>https://pib.gov.in/PressReleasePage.aspx?PRID=2100001</link>
            <description><![CDATA[देश के करोड़ों किसानों के खाते में ₹2000 की राशि ट्रांसफर की गई।]]></description>
            <pubDate>Tue, 22 Dec 2026 08:00:00 GMT</pubDate>
          </item>
          <item>
            <title>Fake Blog Post</title>
            <link>https://spamblog.example.com/post</link>
            <description>Spam</description>
            <pubDate>Tue, 22 Dec 2026 07:00:00 GMT</pubDate>
          </item>
        </channel>
      </rss>`;

    const items = parseRssItems(xml);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe('पीएम किसान सम्मान निधि की नई किस्त जारी');
    expect(items[0].link).toBe('https://pib.gov.in/PressReleasePage.aspx?PRID=2100001');
    expect(items[0].isoDate).toBe('2026-12-22');
  });

  it('strips scripts, styles, and HTML tags into a bounded plain-text excerpt', () => {
    const html = `<html><head><style>.a{color:red}</style><script>alert(1)</script></head><body><h1>पीएम आवास योजना</h1><p>पात्र ग्रामीण परिवारों को पक्का मकान मिलेगा।</p></body></html>`;
    const excerpt = stripHtmlToExcerpt(html, 80);
    expect(excerpt).toContain('पीएम आवास योजना');
    expect(excerpt).not.toContain('alert(1)');
    expect(excerpt).not.toContain('<p>');
    expect(excerpt.length).toBeLessThanOrEqual(80);
  });
});

describe('Security & Relevance Filtering', () => {
  it('allows only trusted HTTPS .gov.in and .nic.in domains and rejects unsafe or third-party URLs', () => {
    expect(isTrustedGovUrl('https://pib.gov.in/PressReleasePage.aspx?PRID=1')).toBe(true);
    expect(isTrustedGovUrl('https://www.myscheme.gov.in/schemes/pm-kisan')).toBe(true);
    expect(isTrustedGovUrl('https://up.gov.in/hi')).toBe(true);
    expect(isTrustedGovUrl('https://scholarships.gov.in/')).toBe(true);
    expect(isTrustedGovUrl('https://nrega.nic.in/')).toBe(true);

    expect(isTrustedGovUrl('http://pib.gov.in/insecure')).toBe(false);
    expect(isTrustedGovUrl('https://sarkariyojanafakeblog.com/pm-kisan')).toBe(false);
    expect(isTrustedGovUrl('javascript:alert(1)')).toBe(false);
    expect(isTrustedGovUrl('https://evil.com/?next=pib.gov.in')).toBe(false);
  });

  it('filters citizen scheme announcements while skipping irrelevant non-scheme news', () => {
    expect(
      isRelevantSchemeItem({
        title: 'मंत्रिमंडल ने पीएम सूर्य घर मुफ्त बिजली योजना के विस्तार को मंजूरी दी',
        description: 'पात्र परिवारों को सोलर सब्सिडी और आवेदन पोर्टल की सुविधा मिलेगी।'
      })
    ).toBe(true);

    expect(
      isRelevantSchemeItem({
        title: 'Routine diplomatic visit and bilateral cultural exchange meeting held',
        description: 'Officials discussed bilateral trade memorandums in New Delhi.'
      })
    ).toBe(false);
  });

  it('detects duplicate schemes by official URL or normalized scheme title', () => {
    const existing = [
      {
        slug: 'pm-kisan-samman-nidhi',
        titleHi: 'प्रधानमंत्री किसान सम्मान निधि योजना',
        shortTitleHi: 'पीएम किसान सम्मान निधि',
        officialUrl: 'https://pmkisan.gov.in/'
      }
    ];

    expect(
      findDuplicateScheme(existing, {
        title: 'PM Kisan Samman Nidhi 21st Installment Update',
        officialUrl: 'https://pmkisan.gov.in/'
      })?.slug
    ).toBe('pm-kisan-samman-nidhi');

    expect(
      findDuplicateScheme(existing, {
        title: 'प्रधानमंत्री किसान सम्मान निधि योजना अपडेट',
        officialUrl: 'https://pib.gov.in/PressReleasePage.aspx?PRID=99999'
      })?.slug
    ).toBe('pm-kisan-samman-nidhi');

    const awasExisting = [
      {
        slug: 'pm-awas-yojana-gramin',
        titleHi: 'प्रधानमंत्री आवास योजना (ग्रामीण) — PMAY-G',
        shortTitleHi: 'पीएम आवास योजना ग्रामीण',
        officialUrl: 'https://pmayg.nic.in/'
      }
    ];
    expect(
      findDuplicateScheme(awasExisting, {
        title: 'प्रधानमंत्री आवास योजना–ग्रामीण के अंतर्गत स्वीकृत घर',
        officialUrl: 'https://pib.gov.in/PressReleaseIframePage.aspx?PRID=2353350'
      })?.slug
    ).toBe('pm-awas-yojana-gramin');
  });

  it('creates clean ASCII URL slugs', () => {
    expect(extractSlugFromTitle('PM Surya Ghar Muft Bijli Yojana 2026!')).toBe(
      'pm-surya-ghar-muft-bijli-yojana-2026'
    );
  });
});

describe('Gemini Output Validation & Graceful Updater Fallback', () => {
  it('parses fenced JSON from Gemini and rejects invalid schemas cleanly', () => {
    const fenced = '```json\n' + JSON.stringify({
      slug: 'pm-vidyalaxmi-yojana',
      titleHi: 'पीएम विद्यालक्ष्मी शिक्षा ऋण योजना',
      shortTitleHi: 'पीएम विद्यालक्ष्मी योजना',
      summaryHi: 'उच्च शिक्षा के लिए बिना गारंटी सस्ता शिक्षा ऋण और ब्याज सब्सिडी।',
      category: 'chhatra',
      stateSlug: 'central',
      beneficiaries: ['chhatra', 'yuva'],
      status: 'active',
      benefitHighlightHi: '3% ब्याज सब्सिडी व गारंटी सहायता',
      publishedAt: '2026-12-22',
      updatedAt: '2026-12-22',
      lastVerifiedAt: '2026-12-22',
      officialUrl: 'https://pmvidyalaxmi.co.in/',
      sourceNameHi: 'शिक्षा मंत्रालय, भारत सरकार',
      image: '/images/cat-student.jpg',
      overviewHi: 'यह योजना मेधावी छात्रों को उच्च संस्थानों में पढ़ाई हेतु शिक्षा ऋण देती है।',
      benefitsTable: [{ labelHi: 'ब्याज सब्सिडी', valueHi: '3% वार्षिक' }],
      eligibilityHi: ['मान्यता प्राप्त संस्थान में प्रवेश'],
      notEligibleHi: ['आय सीमा से ऊपर परिवार'],
      documentsHi: ['आधार कार्ड', 'प्रवेश पत्र', 'आय प्रमाण पत्र'],
      applyStepsHi: ['आधिकारिक पोर्टल खोलें', 'रजिस्ट्रेशन करें', 'दस्तावेज अपलोड करें'],
      faqs: [
        { q: 'कौन आवेदन कर सकता है?', a: 'पात्र छात्र आवेदन कर सकते हैं।' },
        { q: 'क्या गारंटी जरूरी है?', a: 'नहीं, तय सीमा तक गारंटी मुक्त ऋण मिलता है।' }
      ],
      featured: false
    }) + '\n```';

    // Non-.gov.in officialUrl must be rejected when strict gov domain is required
    const rejected = parseAndValidateGeminiScheme(fenced, {
      allowedCategories: new Set(['chhatra']),
      allowedStates: new Set(['central']),
      requireGovDomain: true
    });
    expect(rejected.ok).toBe(false);

    const validGov = fenced.replace('https://pmvidyalaxmi.co.in/', 'https://pib.gov.in/vidyalaxmi');
    const accepted = parseAndValidateGeminiScheme(validGov, {
      allowedCategories: new Set(['chhatra']),
      allowedStates: new Set(['central']),
      requireGovDomain: true
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.data.slug).toBe('pm-vidyalaxmi-yojana');
  });

  it('completes dry-run gracefully even when GEMINI_API_KEY is absent and a feed fails', async () => {
    const result = await runDailyUpdate({
      dryRun: true,
      apiKey: '',
      feeds: [
        {
          name: 'Mock Broken Feed',
          url: 'https://pib.gov.in/broken.xml',
          fetchImpl: async () => {
            throw new Error('Network timeout');
          }
        },
        {
          name: 'Mock PIB Hindi',
          url: 'https://pib.gov.in/rss.xml',
          fetchImpl: async () => `<?xml version="1.0"?><rss><channel><item>
            <title>प्रधानमंत्री आवास योजना ग्रामीण के नए लक्ष्य को स्वीकृति</title>
            <link>https://pib.gov.in/PressReleasePage.aspx?PRID=220001</link>
            <description>पात्र ग्रामीण परिवारों को पक्के आवास के लिए वित्तीय सहायता मिलेगी।</description>
            <pubDate>Tue, 22 Dec 2026 06:00:00 GMT</pubDate>
          </item></channel></rss>`
        }
      ]
    });

    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(1);
    expect(result.addedUpdates.length).toBeGreaterThanOrEqual(1);
    expect(result.addedSchemes).toHaveLength(0);
  });

  it('skips English-only feed items when GEMINI_API_KEY is absent to keep portal 100% Hindi', async () => {
    const result = await runDailyUpdate({
      dryRun: true,
      apiKey: '',
      feeds: [
        {
          name: 'Mock PIB English',
          url: 'https://pib.gov.in/en.xml',
          fetchImpl: async () => `<?xml version="1.0"?><rss><channel><item>
            <title>Cabinet approves new PM Kisan subsidy scheme</title>
            <link>https://pib.gov.in/PressReleasePage.aspx?PRID=990011</link>
          </item></channel></rss>`
        }
      ]
    });

    expect(result.ok).toBe(true);
    expect(result.addedUpdates).toHaveLength(0);
  });

  it('uses gemini-3.5-flash-lite by default and skips thought parts when reading response text', () => {
    expect(DEFAULT_GEMINI_MODEL).toBe('gemini-3.5-flash-lite');
    const text = extractGeminiResponseText({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: 'internal reasoning...' },
              { text: '{"slug":"test-yojana"}' }
            ]
          }
        }
      ]
    });
    expect(text).toBe('{"slug":"test-yojana"}');
  });

  it('fills derived image path from category when Gemini omits image', () => {
    const jsonWithoutImage = JSON.stringify({
      slug: 'pm-ebus-seva-yojana',
      titleHi: 'पीएम ई-बस सेवा योजना',
      shortTitleHi: 'पीएम ई-बस सेवा',
      summaryHi: 'शहरी सार्वजनिक परिवहन में हरित इलेक्ट्रिक बसों की सुविधा का विस्तार।',
      category: 'rozgar-vyapar',
      stateSlug: 'central',
      beneficiaries: ['yuva', 'shramik'],
      status: 'active',
      benefitHighlightHi: 'आधुनिक ई-बस सार्वजनिक परिवहन सुविधा',
      publishedAt: '2026-12-22',
      updatedAt: '2026-12-22',
      lastVerifiedAt: '2026-12-22',
      officialUrl: 'https://pib.gov.in/PressReleaseIframePage.aspx?PRID=9998887',
      sourceNameHi: 'आवासन और शहरी कार्य मंत्रालय, भारत सरकार',
      overviewHi: 'केंद्र सरकार की यह पहल राज्यों और शहरों में प्रदूषण रहित ई-बस संचालन को बढ़ावा देती है।',
      benefitsTable: [{ labelHi: 'मुख्य लाभ', valueHi: 'इलेक्ट्रिक बस नेटवर्क विस्तार' }],
      eligibilityHi: ['पात्र राज्य एवं शहरी परिवहन निकाय व नागरिक'],
      notEligibleHi: ['गैर-अधिसूचित निजी व्यावसायिक वाहन'],
      documentsHi: ['आधार कार्ड', 'निवास प्रमाण', 'यात्रा पास / पहचान पत्र'],
      applyStepsHi: [
        'आधिकारिक पोर्टल पर अधिसूचना देखें',
        'संबंधित राज्य परिवहन पोर्टल खोलें',
        'यात्रा पास या सेवा के लिए पंजीकरण करें'
      ],
      faqs: [
        { q: 'यह सेवा किन शहरों में लागू है?', a: 'अधिसूचित शहरों में चरणबद्ध लागू की जा रही है।' },
        { q: 'आधिकारिक सूचना कहाँ देखें?', a: 'pib.gov.in और मंत्रालय के पोर्टल पर देखें।' }
      ]
    });

    const parsed = parseAndValidateGeminiScheme(jsonWithoutImage, {
      allowedCategories: new Set(['rozgar-vyapar']),
      allowedStates: new Set(['central']),
      requireGovDomain: true
    });

    expect(parsed.ok).toBe(true);
    expect(parsed.data.image).toBe('/images/cat-business.jpg');
    expect(parsed.data.featured).toBe(false);
  });

  it('always overrides placeholder category image to match the scheme category', () => {
    const mismatched = JSON.stringify({
      slug: 'kisan-urvarak-test',
      titleHi: 'किसान उर्वरक आपूर्ति योजना',
      shortTitleHi: 'किसान उर्वरक आपूर्ति',
      summaryHi: 'किसानों को समय पर खाद व उर्वरक उपलब्ध कराने की योजना।',
      category: 'kisan',
      stateSlug: 'central',
      beneficiaries: ['kisan'],
      status: 'active',
      benefitHighlightHi: 'किसानों को समय पर उर्वरक आपूर्ति',
      publishedAt: '2026-12-22',
      updatedAt: '2026-12-22',
      lastVerifiedAt: '2026-12-22',
      officialUrl: 'https://pib.gov.in/PressReleaseIframePage.aspx?PRID=2353439',
      sourceNameHi: 'रसायन एवं उर्वरक मंत्रालय',
      image: '/images/cat-pension.jpg',
      overviewHi: 'यह योजना देशभर के किसानों को उर्वरकों की समय पर आपूर्ति सुनिश्चित करती है।',
      benefitsTable: [{ labelHi: 'मुख्य लाभ', valueHi: 'पर्याप्त उर्वरक आपूर्ति' }],
      eligibilityHi: ['देश के सभी किसान'],
      notEligibleHi: ['गैर-कृषि व्यावसायिक जमाखोर'],
      documentsHi: ['आधार कार्ड', 'किसान पहचान पत्र', 'खतौनी दस्तावेज'],
      applyStepsHi: ['आधिकारिक पोर्टल खोलें', 'दिशानिर्देश पढ़ें', 'केंद्र से उर्वरक लें'],
      faqs: [
        { q: 'उद्देश्य क्या है?', a: 'उर्वरकों की समय पर आपूर्ति।' },
        { q: 'आधिकारिक स्रोत क्या है?', a: 'pib.gov.in पर देखें।' }
      ],
      featured: true
    });

    const parsed = parseAndValidateGeminiScheme(mismatched, {
      allowedCategories: new Set(['kisan']),
      allowedStates: new Set(['central']),
      requireGovDomain: true
    });

    expect(parsed.ok).toBe(true);
    expect(parsed.data.image).toBe('/images/cat-kisan.jpg');
    expect(parsed.data.featured).toBe(false);
  });
});
