# YojanaSetu (योजनासेतु) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify the complete **YojanaSetu** Hindi Sarkari Yojana portal with bespoke editorial images, all 36 States/UTs coverage, interactive eligibility finder, Google SEO/Schema/Sitemap, AdSense-ready legal pages, and a cloud-scheduled GitHub Actions daily auto-updater.

**Architecture:** Astro static site (`output: 'static'`) styled with Tailwind CSS v4 and Devanagari typography, backed by Zod-validated JSON datasets (`src/data/`). A Node.js ESM daily updater (`scripts/daily-update.mjs`) fetches verified `.gov.in` feeds, filters & deduplicates items, optionally enriches into structured Hindi via Gemini API, validates with Zod, and auto-commits via GitHub Actions for Cloudflare Pages deployment.

**Tech Stack:** Astro 7, Tailwind CSS v4 (`@tailwindcss/vite`), `@astrojs/sitemap`, Zod, Vitest, Node.js 26 ESM, GitHub Actions, Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-22-yojana-setu-design.md`

## Global Constraints
- All user-facing website copy, headings, metadata, and legal pages must be in clean, accessible Hindi (`lang="hi"`).
- Every scheme and daily update must link only to `https://` official or verified `.gov.in` / `.nic.in` sources (`officialUrl`).
- All 28 States and 8 Union Territories (36 total) must have dedicated routes (`/rajya/[slug]/`) and non-empty guidance (state schemes + central coverage).
- Daily updater must never fail the build if `GEMINI_API_KEY` is missing or an external feed times out, and must cap new AI-written schemes per run to avoid spam/thin content.
- Follow strict TDD for all testable logic modules (`src/lib/` and `scripts/lib/`): write failing Vitest test first, verify failure, implement minimal code, verify pass.

## Review Focus
- **Non-`.gov.in` or unsafe URLs (`javascript:`, `http:`, third-party blog spam) entering from RSS feeds:** Must be rejected by URL validator (`isTrustedGovUrl` / `resolveOfficialUrl`).
- **Missing or rate-limited `GEMINI_API_KEY` in GitHub Actions:** Updater must degrade gracefully without throwing or overwriting valid existing scheme files.
- **Duplicate scheme creation when PIB publishes follow-up press releases for the same scheme (e.g. PM-KISAN 19th vs 20th installment):** Deduplicator must catch matching URLs and normalized scheme titles, logging to `updates.json` rather than creating duplicate scheme slugs.
- **Empty State/UT pages:** A state with fewer state-specific schemes must still render verified state portal info and Central schemes applicable across India, never a blank page.
- **Malformed JSON or missing fields from Gemini API response:** Parser must strip code fences, validate strictly with `SchemeSchema`, and reject invalid drafts cleanly.

---

### Task 1: Project Scaffolding & Test Harness Setup
**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.mjs`, `src/styles/global.css`, `public/robots.txt`, `public/ads.txt`

- [ ] **Step 1:** Initialize `package.json` with Astro, `@tailwindcss/vite`, `tailwindcss`, `@astrojs/sitemap`, `zod`, and `vitest` (`test` script).
- [ ] **Step 2:** Install dependencies (`npm install`) and verify `npx vitest --version` works.
- [ ] **Step 3:** Configure `astro.config.mjs` (static output, site URL env/fallback, sitemap integration, Tailwind Vite plugin) and `src/styles/global.css` with Civic Editorial tokens (`--color-ivory`, `--color-indigo`, `--color-saffron`, `--color-emerald`, Devanagari font stack).
- [ ] **Step 4:** Create `public/robots.txt` and `public/ads.txt` template.

### Task 2: Generate Bespoke Editorial Images (`image-generator`)
**Files:**
- Create: `public/images/hero-yojana-setu.png`, `public/images/cat-kisan.png`, `public/images/cat-mahila.png`, `public/images/cat-student.png`, `public/images/cat-awas.png`, `public/images/cat-health.png`, `public/images/cat-business.png`, `public/images/og-default.png`

- [ ] **Step 1:** Dispatch `image-generator` subagent calls to create cohesive, text-free Indian civic editorial PNG illustrations on warm ivory/indigo/saffron/emerald palette.
- [ ] **Step 2:** Copy/save verified generated images into `public/images/` and verify all 8 files exist and are non-empty.

### Task 3: Schemas, Data Loaders & Validation (TDD)
**Files:**
- Create: `src/lib/schemas.mjs`, `src/lib/catalog.mjs`, `tests/catalog.test.mjs`

- [ ] **Step 1 (RED):** Write failing tests in `tests/catalog.test.mjs` asserting:
  - `states.json` has exactly 36 entries (28 states + 8 UTs) plus `central` handling.
  - Every scheme validates against `SchemeSchema`, uses `https://` official URL, references valid category & state slugs.
  - `getSchemesForState(stateSlug)` returns both state-specific schemes and Central schemes (never empty for any of the 36 states/UTs).
  - `filterSchemes({ query, stateSlug, category, beneficiary })` filters accurately across Hindi/English terms.
- [ ] **Step 2:** Run `npx vitest run tests/catalog.test.mjs` and verify it fails (`Cannot find module`).
- [ ] **Step 3 (GREEN):** Implement `src/lib/schemas.mjs` (`SchemeSchema`, `StateSchema`, `CategorySchema`, `UpdateSchema`) and `src/lib/catalog.mjs` (`loadStates`, `loadCategories`, `loadAllSchemes`, `loadUpdates`, `getSchemesForState`, `filterSchemes`).
- [ ] **Step 4:** Create `src/data/states.json` (all 28 States + 8 UTs with official portal links), `src/data/categories.json` (7 categories), `src/data/schemes/*.json` (rich curated Hindi schemes covering Central + State-specific schemes across India), and `src/data/updates.json`.
- [ ] **Step 5:** Run `npx vitest run tests/catalog.test.mjs` and confirm all tests pass.

### Task 4: Portal UI, Components, SEO & Legal Pages
**Files:**
- Create: `src/layouts/BaseLayout.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/SchemeCard.astro`, `src/components/EligibilityFinder.astro`, `src/components/AdSlot.astro`, `src/components/TrustBanner.astro`, `src/lib/seo.mjs`, `tests/seo.test.mjs`
- Create: `src/pages/index.astro`, `src/pages/yojana/index.astro`, `src/pages/yojana/[slug].astro`, `src/pages/rajya/index.astro`, `src/pages/rajya/[slug].astro`, `src/pages/shreni/[slug].astro`, `src/pages/updates.astro`, `src/pages/khoj.astro`, `src/pages/rss.xml.js`
- Create: `src/pages/hamare-baare-mein.astro`, `src/pages/sampark.astro`, `src/pages/privacy-policy.astro`, `src/pages/disclaimer.astro`, `src/pages/terms.astro`

- [ ] **Step 1 (RED):** Write failing tests in `tests/seo.test.mjs` for `buildSchemeJsonLd(scheme, siteUrl)` and `buildBreadcrumbJsonLd(items, siteUrl)` verifying `GovernmentService`, `FAQPage`, `Article`, and `BreadcrumbList` schema output.
- [ ] **Step 2:** Verify RED failure via `npx vitest run tests/seo.test.mjs`.
- [ ] **Step 3 (GREEN):** Implement `src/lib/seo.mjs` and verify tests pass.
- [ ] **Step 4:** Build `BaseLayout.astro` (Devanagari fonts, reading size toggle, SEO meta tags, OpenGraph/Twitter tags, JSON-LD injection, AdSense script hook when configured), `Header.astro`, `Footer.astro`, and UI components.
- [ ] **Step 5:** Build all pages (`/`, `/yojana/`, `/yojana/[slug]/`, `/rajya/`, `/rajya/[slug]/` for all 36 states/UTs, `/shreni/[slug]/`, `/updates/`, `/khoj/`, `/rss.xml`, and the 5 Hindi legal pages).

### Task 5: Cloud Daily Auto-Updater & GitHub Actions Pipeline (TDD)
**Files:**
- Create: `scripts/lib/feed-parser.mjs`, `scripts/lib/scheme-filter.mjs`, `scripts/lib/gemini-writer.mjs`, `scripts/daily-update.mjs`, `.github/workflows/daily-yojana-update.yml`, `.github/workflows/ci.yml`, `DEPLOYMENT-SETUP.md`, `tests/updater.test.mjs`

- [ ] **Step 1 (RED):** Write failing tests in `tests/updater.test.mjs` covering:
  - XML/RSS item extraction (`parseRssItems`) handling CDATA, encoded entities, and missing fields.
  - Official URL validation (`isTrustedGovUrl` accepting `.gov.in` / `.nic.in` HTTPS links and rejecting arbitrary blogs or `javascript:`).
  - Relevance & deduplication (`isRelevantSchemeItem`, `findDuplicateScheme`).
  - Gemini JSON parsing & Zod validation (`parseAndValidateGeminiScheme`) handling fenced JSON and rejecting invalid/malformed structures.
  - End-to-end dry-run (`runDailyUpdate` with mocked fetcher & no API key) confirming graceful fallback and zero crash.
- [ ] **Step 2:** Verify RED failure via `npx vitest run tests/updater.test.mjs`.
- [ ] **Step 3 (GREEN):** Implement `scripts/lib/feed-parser.mjs`, `scripts/lib/scheme-filter.mjs`, `scripts/lib/gemini-writer.mjs`, and `scripts/daily-update.mjs` (`--dry-run` support).
- [ ] **Step 4:** Verify all tests in `tests/updater.test.mjs` pass.
- [ ] **Step 5:** Create `.github/workflows/daily-yojana-update.yml` (scheduled twice daily IST + `workflow_dispatch`, runs `npm run update:daily`, `npm test`, `npm run build`, commits & pushes changes) and `.github/workflows/ci.yml` + `DEPLOYMENT-SETUP.md` (clear Hindi+Hinglish setup steps for GitHub + Cloudflare Pages + `GEMINI_API_KEY`).

### Task 6: Build & Output Verification (TDD + Production Build)
**Files:**
- Create: `tests/build-output.test.mjs`

- [ ] **Step 1:** Run full test suite (`npm test`) and production Astro build (`npm run build`).
- [ ] **Step 2:** Write and run `tests/build-output.test.mjs` verifying `dist/` contains:
  - `dist/index.html` with `lang="hi"` and valid UTF-8 Hindi content
  - All 36 state/UT HTML pages under `dist/rajya/<slug>/index.html`
  - All scheme pages with JSON-LD `GovernmentService` & `FAQPage`
  - `dist/sitemap-index.xml`, `dist/robots.txt`, `dist/ads.txt`, `dist/rss.xml`
  - All 8 images in `dist/images/`
  - All 5 legal pages.
- [ ] **Step 3:** Run `node scripts/daily-update.mjs --dry-run` and confirm clean exit 0.

### Task 7: Live Browser Preview & Visual Verification
- [ ] **Step 1:** Start `npx astro preview --port 4321` as a daemon server.
- [ ] **Step 2:** Delegate to `browser` subagent to open `http://localhost:4321`, inspect homepage, state directory, scheme detail page (document checklist + font toggle + images), and eligibility finder on desktop & mobile viewports, checking for console errors, broken images, or layout issues.
- [ ] **Step 3:** Fix any visual/layout issues found, rebuild, re-verify tests, stop the preview server cleanly, and summarize everything for the user.
