import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveDefaultDataDir() {
  const direct = path.resolve(__dirname, '..', 'data');
  if (fsSync.existsSync(path.join(direct, 'states.json'))) {
    return direct;
  }

  const fromCwd = path.resolve(process.cwd(), 'src', 'data');
  if (fsSync.existsSync(path.join(fromCwd, 'states.json'))) {
    return fromCwd;
  }

  let cursor = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(cursor, 'src', 'data');
    if (fsSync.existsSync(path.join(candidate, 'states.json'))) {
      return candidate;
    }
    cursor = path.dirname(cursor);
  }

  return direct;
}

const DATA_DIR = resolveDefaultDataDir();

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

export async function loadStates(dataDir = DATA_DIR) {
  return readJson(path.join(dataDir, 'states.json'));
}

export async function loadCategories(dataDir = DATA_DIR) {
  return readJson(path.join(dataDir, 'categories.json'));
}

export async function loadUpdates(dataDir = DATA_DIR) {
  const items = await readJson(path.join(dataDir, 'updates.json'));
  return [...items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function loadAllSchemes(dataDir = DATA_DIR) {
  const schemesDir = path.join(dataDir, 'schemes');
  const entries = await fs.readdir(schemesDir, { withFileTypes: true });
  const jsonFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort();

  const schemes = await Promise.all(
    jsonFiles.map((fileName) => readJson(path.join(schemesDir, fileName)))
  );

  return schemes.sort((a, b) => {
    if (Boolean(b.featured) !== Boolean(a.featured)) {
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function getSchemesForState(schemes, stateSlug) {
  const stateSchemes = schemes.filter((s) => s.stateSlug === stateSlug);
  const centralSchemes = schemes.filter((s) => s.stateSlug === 'central');
  return {
    stateSchemes,
    centralSchemes,
    allApplicable: [...stateSchemes, ...centralSchemes]
  };
}

export function filterSchemes(schemes, filters = {}) {
  const {
    query = '',
    stateSlug = 'all',
    category = 'all',
    beneficiary = 'all',
    includeCentral = true
  } = filters;

  const q = query.trim().toLowerCase();

  return schemes.filter((scheme) => {
    if (stateSlug && stateSlug !== 'all') {
      const matchesState = scheme.stateSlug === stateSlug;
      const matchesCentral = includeCentral && scheme.stateSlug === 'central';
      if (!matchesState && !matchesCentral) return false;
    }

    if (category && category !== 'all' && scheme.category !== category) {
      return false;
    }

    if (
      beneficiary &&
      beneficiary !== 'all' &&
      !scheme.beneficiaries.includes(beneficiary)
    ) {
      return false;
    }

    if (q) {
      const haystack = [
        scheme.titleHi,
        scheme.shortTitleHi,
        scheme.summaryHi,
        scheme.benefitHighlightHi,
        scheme.slug,
        scheme.sourceNameHi
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}
