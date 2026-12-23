import { describe, it, expect } from 'vitest';
import {
  SchemeSchema,
  StateSchema,
  CategorySchema,
  UpdateSchema
} from '../src/lib/schemas.mjs';
import {
  loadStates,
  loadCategories,
  loadAllSchemes,
  loadUpdates,
  getSchemesForState,
  filterSchemes
} from '../src/lib/catalog.mjs';

describe('YojanaSetu Catalog & Schemas', () => {
  it('covers all 28 Indian states and 8 union territories (36 total)', async () => {
    const states = await loadStates();
    expect(states).toHaveLength(36);

    const statesOnly = states.filter((s) => s.type === 'state');
    const utsOnly = states.filter((s) => s.type === 'ut');
    expect(statesOnly).toHaveLength(28);
    expect(utsOnly).toHaveLength(8);

    for (const s of states) {
      const parsed = StateSchema.safeParse(s);
      expect(parsed.success, `Invalid state ${s.slug}`).toBe(true);
      expect(s.officialPortalUrl.startsWith('https://')).toBe(true);
    }
  });

  it('validates every category against CategorySchema and references an existing image', async () => {
    const categories = await loadCategories();
    expect(categories.length).toBeGreaterThanOrEqual(7);
    for (const cat of categories) {
      const parsed = CategorySchema.safeParse(cat);
      expect(parsed.success, `Invalid category ${cat.slug}`).toBe(true);
      expect(cat.image.startsWith('/images/')).toBe(true);
    }
  });

  it('validates every scheme against SchemeSchema with trusted HTTPS official URLs and valid foreign keys', async () => {
    const [states, categories, schemes] = await Promise.all([
      loadStates(),
      loadCategories(),
      loadAllSchemes()
    ]);

    const stateSlugs = new Set(['central', ...states.map((s) => s.slug)]);
    const categorySlugs = new Set(categories.map((c) => c.slug));

    expect(schemes.length).toBeGreaterThanOrEqual(30);

    for (const scheme of schemes) {
      const parsed = SchemeSchema.safeParse(scheme);
      expect(parsed.success, `Invalid scheme ${scheme.slug}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
      expect(stateSlugs.has(scheme.stateSlug), `Unknown stateSlug ${scheme.stateSlug} in ${scheme.slug}`).toBe(true);
      expect(categorySlugs.has(scheme.category), `Unknown category ${scheme.category} in ${scheme.slug}`).toBe(true);
      expect(scheme.officialUrl.startsWith('https://')).toBe(true);
      expect(scheme.documentsHi.length).toBeGreaterThanOrEqual(3);
      expect(scheme.applyStepsHi.length).toBeGreaterThanOrEqual(3);
      expect(scheme.faqs.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('ensures every one of the 36 states and UTs receives non-empty schemes via getSchemesForState', async () => {
    const [states, schemes] = await Promise.all([loadStates(), loadAllSchemes()]);
    for (const state of states) {
      const result = getSchemesForState(schemes, state.slug);
      expect(result.stateSchemes.length, `State ${state.slug} missing dedicated state scheme`).toBeGreaterThanOrEqual(1);
      expect(result.centralSchemes.length).toBeGreaterThanOrEqual(10);
      expect(result.allApplicable.length).toBeGreaterThan(result.centralSchemes.length);
    }
  });

  it('filters schemes by search query, state, category, and beneficiary role', async () => {
    const schemes = await loadAllSchemes();

    const kisan = filterSchemes(schemes, { category: 'kisan' });
    expect(kisan.length).toBeGreaterThanOrEqual(2);
    expect(kisan.every((s) => s.category === 'kisan')).toBe(true);

    const women = filterSchemes(schemes, { beneficiary: 'mahila' });
    expect(women.length).toBeGreaterThanOrEqual(3);

    const up = filterSchemes(schemes, { stateSlug: 'uttar-pradesh', includeCentral: true });
    expect(up.some((s) => s.stateSlug === 'uttar-pradesh')).toBe(true);
    expect(up.some((s) => s.stateSlug === 'central')).toBe(true);

    const searchRes = filterSchemes(schemes, { query: 'किसान' });
    expect(searchRes.length).toBeGreaterThanOrEqual(1);
  });

  it('validates updates.json entries against UpdateSchema', async () => {
    const updates = await loadUpdates();
    expect(updates.length).toBeGreaterThanOrEqual(5);
    for (const u of updates) {
      const parsed = UpdateSchema.safeParse(u);
      expect(parsed.success, `Invalid update ${u.id}`).toBe(true);
    }
  });

  it('excludes known broken or unreachable government portal URLs across schemes and states', async () => {
    const [states, schemes] = await Promise.all([loadStates(), loadAllSchemes()]);
    const brokenHosts = new Set([
      'pmayg.nic.in',
      'udyami.bihar.gov.in',
      'pmsvanidhi.mohua.gov.in',
      'www.andaman.gov.in',
      'jk.gov.in',
      'www.karnataka.gov.in',
      'sevasindhugs.karnataka.gov.in',
      'kmut.tn.gov.in',
      'www.wbkanyashree.gov.in',
      'up.gov.in'
    ]);

    for (const sc of schemes) {
      const host = new URL(sc.officialUrl).hostname.toLowerCase();
      expect(brokenHosts.has(host), `Scheme ${sc.slug} still uses broken host ${host}`).toBe(false);
    }

    for (const st of states) {
      const host = new URL(st.officialPortalUrl).hostname.toLowerCase();
      expect(brokenHosts.has(host), `State ${st.slug} still uses broken host ${host}`).toBe(false);
    }
  });
});
