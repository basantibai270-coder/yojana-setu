const RELEVANT_KEYWORDS = [
  'yojana',
  'योजना',
  'scheme',
  'kisan',
  'किसान',
  'subsidy',
  'सब्सिडी',
  'scholarship',
  'छात्रवृत्ति',
  'pension',
  'पेंशन',
  'awas',
  'आवास',
  'ration',
  'राशन',
  'ayushman',
  'आयुष्मान',
  'mudra',
  'मुद्रा',
  'vishwakarma',
  'विश्वकर्मा',
  'ujjwala',
  'उज्ज्वला',
  'ladli',
  'लाडली',
  'subhadra',
  'सुभद्रा',
  'mahtari',
  'महतारी',
  'surya ghar',
  'सूर्य घर',
  'lakhpati',
  'लखपति',
  'svanidhi',
  'स्वनिधि',
  'bima',
  'बीमा',
  'installment',
  'किस्त',
  'dbt',
  'portal',
  'पोर्टल',
  'abhiyan',
  'अभियान',
  'kalyan',
  'कल्याण',
  'rozgar',
  'रोज़गार',
  'रोजगार'
];

const EXCLUDE_KEYWORDS = [
  'tender',
  'vacancy',
  'transfer',
  'posting',
  'ipl',
  'cricket',
  'movie',
  'celebrity',
  'bilateral cultural exchange'
];

export function isTrustedGovUrl(urlString) {
  if (!urlString || typeof urlString !== 'string') return false;
  try {
    const parsed = new URL(urlString.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'gov.in' ||
      host.endsWith('.gov.in') ||
      host === 'nic.in' ||
      host.endsWith('.nic.in')
    );
  } catch {
    return false;
  }
}

export function isRelevantSchemeItem(item) {
  const text = `${item?.title || ''} ${item?.description || ''}`.toLowerCase();
  if (!text.trim()) return false;
  if (EXCLUDE_KEYWORDS.some((bad) => text.includes(bad))) {
    return false;
  }
  return RELEVANT_KEYWORDS.some((kw) => text.includes(kw));
}

function normalizeForMatch(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[()\[\],.:;'"!?|–—-]/g, ' ')
    .replace(/(?:^|\s)(202\d|update|updates|अपडेट|योजना|scheme|की|नई|किस्त|को|मंजूरी|जारी)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(str) {
  return normalizeForMatch(str)
    .split(' ')
    .filter((w) => w.length >= 3);
}

export function findDuplicateScheme(existingSchemes, candidate) {
  const candUrl = String(candidate?.officialUrl || '').replace(/\/+$/, '').toLowerCase();
  const candTokens = new Set(tokenize(candidate?.title || candidate?.titleHi || ''));

  for (const scheme of existingSchemes) {
    const existingUrl = String(scheme.officialUrl || '').replace(/\/+$/, '').toLowerCase();
    if (candUrl && existingUrl && candUrl === existingUrl) {
      return scheme;
    }

    const schemeTokens = new Set([
      ...tokenize(scheme.titleHi),
      ...tokenize(scheme.shortTitleHi)
    ]);

    if (candTokens.size === 0 || schemeTokens.size === 0) continue;

    let overlap = 0;
    for (const tok of candTokens) {
      if (schemeTokens.has(tok)) overlap++;
    }
    const minLen = Math.min(candTokens.size, schemeTokens.size);
    if (minLen >= 2 && overlap >= Math.max(2, Math.ceil(minLen * 0.6))) {
      return scheme;
    }
  }

  return null;
}

export function extractSlugFromTitle(title) {
  const cleaned = String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (cleaned.length >= 4) {
    return cleaned.slice(0, 64).replace(/-$/, '');
  }
  return `yojana-${Date.now().toString(36)}`;
}

export function inferCategory(text) {
  const lower = String(text || '').toLowerCase();
  if (/(kisan|किसान|fasal|फसल|krishi|कृषि|kusum)/.test(lower)) return 'kisan';
  if (/(mahila|महिला|ladli|लाडली|ujjwala|उज्ज्वला|didi|दीदी|subhadra|सुभद्रा|mahtari|महतारी|beti|बेटी)/.test(lower)) return 'mahila';
  if (/(scholarship|छात्रवृत्ति|student|छात्र|vidya|विद्या|education|शिक्षा)/.test(lower)) return 'chhatra';
  if (/(awas|आवास|ration|राशन|bijli|बिजली|surya ghar|सूर्य घर)/.test(lower)) return 'awas-ration';
  if (/(ayushman|आयुष्मान|health|स्वास्थ्य|matru|मातृ|hospital)/.test(lower)) return 'swasthya';
  if (/(mudra|मुद्रा|vishwakarma|विश्वकर्मा|svanidhi|स्वनिधि|udyami|उद्यमी|loan|ऋण|rozgar|रोज़गार)/.test(lower)) return 'rozgar-vyapar';
  return 'pension-suraksha';
}

const CATEGORY_IMAGES = {
  kisan: '/images/cat-kisan.jpg',
  mahila: '/images/cat-mahila.jpg',
  chhatra: '/images/cat-student.jpg',
  'awas-ration': '/images/cat-awas.jpg',
  swasthya: '/images/cat-health.jpg',
  'rozgar-vyapar': '/images/cat-business.jpg',
  'pension-suraksha': '/images/cat-pension.jpg'
};

export function imageForCategory(categorySlug) {
  return CATEGORY_IMAGES[categorySlug] || '/images/cat-pension.jpg';
}

export function inferStateSlug(text, states = []) {
  const lower = String(text || '').toLowerCase();
  for (const st of states) {
    if (
      lower.includes(st.nameEn.toLowerCase()) ||
      lower.includes(st.nameHi.toLowerCase())
    ) {
      return st.slug;
    }
  }
  return 'central';
}
