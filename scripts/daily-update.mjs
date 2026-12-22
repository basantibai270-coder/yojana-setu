import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadStates,
  loadCategories,
  loadAllSchemes,
  loadUpdates
} from '../src/lib/catalog.mjs';
import { UpdateSchema } from '../src/lib/schemas.mjs';
import { parseRssItems, stripHtmlToExcerpt } from './lib/feed-parser.mjs';
import {
  isTrustedGovUrl,
  isRelevantSchemeItem,
  findDuplicateScheme,
  inferCategory,
  inferStateSlug
} from './lib/scheme-filter.mjs';
import { generateSchemeWithGemini } from './lib/gemini-writer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'src', 'data');

const DEFAULT_FEEDS = [
  {
    name: 'PIB Hindi Press Releases',
    url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3'
  },
  {
    name: 'PIB English Press Releases',
    url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3'
  }
];

async function fetchTextWithTimeout(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/rss+xml, application/xml, text/xml, */*'
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function runDailyUpdate(options = {}) {
  const {
    dryRun = false,
    apiKey = process.env.GEMINI_API_KEY || '',
    feeds = DEFAULT_FEEDS,
    dataDir = DATA_DIR,
    maxNewSchemes = 3,
    maxNewUpdates = 8,
    todayIso = new Date().toISOString().slice(0, 10)
  } = options;

  const [states, categories, existingSchemes, existingUpdates] = await Promise.all([
    loadStates(dataDir),
    loadCategories(dataDir),
    loadAllSchemes(dataDir),
    loadUpdates(dataDir)
  ]);

  const errors = [];
  const rawItems = [];

  for (const feed of feeds) {
    try {
      const xml = feed.fetchImpl
        ? await feed.fetchImpl(feed.url)
        : await fetchTextWithTimeout(feed.url);
      const parsed = parseRssItems(xml);
      rawItems.push(...parsed);
    } catch (err) {
      errors.push(`${feed.name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const seenUrls = new Set(
    existingUpdates.map((u) => String(u.sourceUrl || '').replace(/\/+$/, '').toLowerCase())
  );

  const candidates = [];
  for (const item of rawItems) {
    if (!isTrustedGovUrl(item.link)) continue;
    if (!isRelevantSchemeItem(item)) continue;
    const normUrl = item.link.replace(/\/+$/, '').toLowerCase();
    if (seenUrls.has(normUrl)) continue;
    seenUrls.add(normUrl);
    candidates.push(item);
  }

  const addedUpdates = [];
  const addedSchemes = [];
  const workingSchemes = [...existingSchemes];

  for (const item of candidates) {
    if (addedUpdates.length >= maxNewUpdates) break;

    const duplicate = findDuplicateScheme(workingSchemes, {
      title: item.title,
      officialUrl: item.link
    });

    const sourceDomain = new URL(item.link).hostname.replace(/^www\./, '');
    const combinedText = `${item.title} ${item.description}`;
    const category = duplicate ? duplicate.category : inferCategory(combinedText);
    const stateSlug = duplicate ? duplicate.stateSlug : inferStateSlug(combinedText, states);

    let linkedSlug = duplicate?.slug;
    let updateTitleHi = item.title;
    let updateSummaryHi = item.description || `${item.title} — आधिकारिक सूचना ${sourceDomain} पर प्रकाशित।`;

    if (!duplicate && apiKey && addedSchemes.length < maxNewSchemes) {
      let enrichedItem = item;
      if (!item.description && isTrustedGovUrl(item.link)) {
        try {
          const releaseHtml = await fetchTextWithTimeout(item.link, 10000);
          const excerpt = stripHtmlToExcerpt(releaseHtml, 1800);
          if (excerpt) {
            enrichedItem = { ...item, description: excerpt };
          }
        } catch {
          // Proceed cleanly with title alone if press release detail page fails
        }
      }

      const generated = await generateSchemeWithGemini(enrichedItem, {
        apiKey,
        states,
        categories,
        todayIso
      });

      if (generated.ok) {
        const schemeData = generated.data;
        const slugTaken = workingSchemes.some((s) => s.slug === schemeData.slug);
        if (!slugTaken) {
          workingSchemes.push(schemeData);
          addedSchemes.push(schemeData);
          linkedSlug = schemeData.slug;
          updateTitleHi = schemeData.titleHi;
          updateSummaryHi = schemeData.summaryHi;
        }
      } else {
        errors.push(`Gemini skipped (${item.title.slice(0, 40)}): ${generated.error}`);
      }
    }

    if (!/[\u0900-\u097F]/.test(updateTitleHi)) {
      continue;
    }

    const updateEntry = {
      id: `upd-${item.isoDate || todayIso}-${Math.abs(hashCode(item.link)).toString(36)}`,
      titleHi: updateTitleHi,
      summaryHi: updateSummaryHi,
      publishedAt: item.isoDate || todayIso,
      sourceDomain,
      sourceUrl: item.link,
      category,
      stateSlug,
      ...(linkedSlug ? { schemeSlug: linkedSlug } : {})
    };

    const validUpdate = UpdateSchema.safeParse(updateEntry);
    if (validUpdate.success) {
      addedUpdates.push(validUpdate.data);
    }
  }

  if (!dryRun && (addedSchemes.length > 0 || addedUpdates.length > 0)) {
    const schemesDir = path.join(dataDir, 'schemes');
    for (const scheme of addedSchemes) {
      await fs.writeFile(
        path.join(schemesDir, `${scheme.slug}.json`),
        JSON.stringify(scheme, null, 2) + '\n',
        'utf8'
      );
    }

    const mergedUpdates = [...addedUpdates, ...existingUpdates]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 60);

    await fs.writeFile(
      path.join(dataDir, 'updates.json'),
      JSON.stringify(mergedUpdates, null, 2) + '\n',
      'utf8'
    );
  }

  return {
    ok: true,
    dryRun,
    fetchedCount: rawItems.length,
    relevantCount: candidates.length,
    addedSchemes,
    addedUpdates,
    errors
  };
}

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const dryRun = process.argv.includes('--dry-run');
  const summary = await runDailyUpdate({ dryRun });
  console.log(
    JSON.stringify(
      {
        ok: summary.ok,
        dryRun: summary.dryRun,
        fetchedCount: summary.fetchedCount,
        relevantCount: summary.relevantCount,
        addedSchemesCount: summary.addedSchemes.length,
        addedUpdatesCount: summary.addedUpdates.length,
        errors: summary.errors
      },
      null,
      2
    )
  );
}
