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

    if (
      parsedJson.category &&
      !parsedJson.image
    ) {
      parsedJson.image = imageForCategory(parsedJson.category);
    }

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
Convert the verified government press release below into ONE valid JSON object matching our schema.
STRICT RULES:
- Output ONLY raw JSON (no markdown fences, no commentary).
- Write clear, simple Hindi (Devanagari) for common citizens.
- NEVER invent fake amounts, dates, or URLs. Use ONLY facts present in the source item; if an exact amount is not in the source, write "आधिकारिक अधिसूचना के अनुसार".
- "officialUrl" MUST remain exactly "${item.link}".
- "slug" MUST be ASCII lowercase kebab-case (3-50 chars, e.g. "pm-example-yojana").
- "category" MUST be one of: ${validCategories}
- "stateSlug" MUST be one of: ${validStates}
- "beneficiaries" MUST be a non-empty array chosen from: ["kisan","mahila","chhatra","yuva","varishth","garib-parivar","vyapari","shramik"]
- "status" MUST be "active"
- "publishedAt", "updatedAt", "lastVerifiedAt" MUST be "${todayIso}"
- "documentsHi" must have at least 3 items, "applyStepsHi" at least 3 items, "faqs" at least 2 Q&A objects ({ "q": "...", "a": "..." }), "benefitsTable" at least 1 row ({ "labelHi": "...", "valueHi": "..." }).
- "featured" MUST be false.

Source Title: ${item.title}
Source Date: ${item.isoDate || todayIso}
Source URL: ${item.link}
Source Description: ${item.description || ''}
`.trim();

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
    return { ok: false, error: err instanceof Error ? err.message : 'Gemini request failed' };
  }
}
