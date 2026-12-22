import { SchemeSchema } from '../../src/lib/schemas.mjs';
import { isTrustedGovUrl, imageForCategory } from './scheme-filter.mjs';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function extractGeminiResponseText(body) {
  const parts = body?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return '';
  const answerPart = parts.find((part) => !part?.thought && typeof part?.text === 'string');
  if (answerPart) return answerPart.text;
  const fallbackPart = parts.find((part) => typeof part?.text === 'string');
  return fallbackPart ? fallbackPart.text : '';
}

function stripJsonFences(rawText) {
  return String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

const VALID_IMAGES = new Set([
  '/images/cat-kisan.jpg',
  '/images/cat-mahila.jpg',
  '/images/cat-student.jpg',
  '/images/cat-awas.jpg',
  '/images/cat-health.jpg',
  '/images/cat-business.jpg',
  '/images/cat-pension.jpg'
]);

export function parseAndValidateGeminiScheme(rawText, options = {}) {
  const {
    allowedCategories = new Set([
      'kisan',
      'mahila',
      'chhatra',
      'awas-ration',
      'swasthya',
      'rozgar-vyapar',
      'pension-suraksha'
    ]),
    allowedStates = new Set(['central']),
    requireGovDomain = true
  } = options;

  try {
    const cleaned = stripJsonFences(rawText);
    const parsedJson = JSON.parse(cleaned);

    if (parsedJson.category && !VALID_IMAGES.has(parsedJson.image)) {
      parsedJson.image = imageForCategory(parsedJson.category);
    }
    parsedJson.featured = false;

    const validated = SchemeSchema.safeParse(parsedJson);
    if (!validated.success) {
      return { ok: false, error: 'Zod validation failed', issues: validated.error.issues };
    }

    const data = validated.data;
    if (!allowedCategories.has(data.category)) {
      return { ok: false, error: `Invalid category: ${data.category}` };
    }
    if (!allowedStates.has(data.stateSlug)) {
      return { ok: false, error: `Invalid stateSlug: ${data.stateSlug}` };
    }
    if (requireGovDomain && !isTrustedGovUrl(data.officialUrl)) {
      return { ok: false, error: `Untrusted officialUrl: ${data.officialUrl}` };
    }

    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
}

export async function generateSchemeWithGemini(item, context) {
  const { apiKey, model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, states, categories, todayIso } = context;
  if (!apiKey) {
    return { ok: false, error: 'GEMINI_API_KEY not configured' };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const validStates = ['central', ...states.map((s) => s.slug)].join(', ');
  const validCategories = categories.map((c) => c.slug).join(', ');

  const prompt = `
You are an accurate Hindi government-scheme editor for YojanaSetu.
Convert the verified government press release below into ONE valid JSON object matching this EXACT JSON schema (all text in simple, accurate Devanagari Hindi except slug/enums/URLs):

{
  "slug": "ascii-kebab-case-slug",
  "titleHi": "योजना का पूरा हिंदी नाम",
  "shortTitleHi": "संक्षिप्त हिंदी नाम",
  "summaryHi": "20-35 शब्दों का सरल हिंदी सारांश",
  "category": "<one of: ${validCategories}>",
  "stateSlug": "<one of: ${validStates}>",
  "beneficiaries": ["<1 or more from: kisan, mahila, chhatra, yuva, varishth, garib-parivar, vyapari, shramik>"],
  "status": "active",
  "benefitHighlightHi": "मुख्य लाभ एक छोटी पंक्ति में",
  "publishedAt": "${todayIso}",
  "updatedAt": "${todayIso}",
  "lastVerifiedAt": "${todayIso}",
  "officialUrl": "${item.link}",
  "sourceNameHi": "संबंधित मंत्रालय या विभाग का हिंदी नाम",
  "image": "/images/cat-pension.jpg",
  "overviewHi": "30-60 शब्दों में योजना का सरल विवरण (सिर्फ स्रोत के तथ्यों पर आधारित)",
  "benefitsTable": [
    { "labelHi": "योजना लाभ / प्रावधान", "valueHi": "स्रोत के अनुसार विवरण" }
  ],
  "eligibilityHi": ["पात्रता बिंदु 1"],
  "notEligibleHi": ["अपवाद या शर्त (यदि स्रोत में स्पष्ट न हो तो 'आधिकारिक नियम अनुसार अपात्र श्रेणी लागू')"],
  "documentsHi": ["आधार कार्ड", "निवास / पहचान पत्र", "बैंक पासबुक या संबंधित दस्तावेज़"],
  "applyStepsHi": [
    "आधिकारिक सरकारी पोर्टल या संबंधित विभाग की वेबसाइट खोलें।",
    "जारी आधिकारिक दिशानिर्देश और पात्रता शर्तें ध्यान से पढ़ें।",
    "निर्धारित प्रक्रिया अनुसार ऑनलाइन या संबंधित कार्यालय में आवेदन पूरा करें।"
  ],
  "faqs": [
    { "q": "इस योजना/घोषणा का मुख्य उद्देश्य क्या है?", "a": "स्रोत के अनुसार सरल उत्तर" },
    { "q": "आधिकारिक जानकारी कहाँ से जांचें?", "a": "आधिकारिक सरकारी पोर्टल ${item.link} से जानकारी सत्यापित करें।" }
  ],
  "featured": false
}

STRICT RULES:
- Output ONLY valid JSON matching every key name above exactly (no markdown fences, no extra text).
- NEVER invent fake amounts, fake dates, or non-government URLs. If an amount is not stated in the source, write "आधिकारिक अधिसूचना के अनुसार".
- "officialUrl" MUST stay exactly "${item.link}".
- "featured" MUST stay false.

Source Title: ${item.title}
Source Date: ${item.isoDate || todayIso}
Source URL: ${item.link}
Source Details: ${item.description || ''}
`.trim();

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      });

      if (!res.ok) {
        if ((res.status === 429 || res.status === 503) && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        return { ok: false, error: `Gemini HTTP ${res.status}` };
      }

      const body = await res.json();
      const text = extractGeminiResponseText(body);
      if (!text) {
        return { ok: false, error: 'Empty Gemini response' };
      }

      return parseAndValidateGeminiScheme(text, {
        allowedCategories: new Set(categories.map((c) => c.slug)),
        allowedStates: new Set(['central', ...states.map((s) => s.slug)]),
        requireGovDomain: true
      });
    } catch (err) {
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      return { ok: false, error: err instanceof Error ? err.message : 'Gemini request failed' };
    }
  }
  return { ok: false, error: 'Gemini request failed' };
}
