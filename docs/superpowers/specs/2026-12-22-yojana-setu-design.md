# YojanaSetu (योजनासेतु) — Design Specification

**Date:** 2026-12-22  
**Workspace:** `C:\Users\intel\.gemini\antigravity\scratch\yojana-setu`  
**Language:** Hindi (`hi-IN`)  
**Hosting & Automation Target:** GitHub (`basantibai270-coder`) + GitHub Actions Daily Cron + Cloudflare Pages (Free Plan, AdSense-permitted)

---

## 1. Purpose & Goals
Build a fast, trustworthy, unique, mobile-first Hindi **Sarkari Yojana & Latest Updates Portal** (**योजनासेतु / YojanaSetu**) that:
1. Covers **Central (केंद्रीय)** schemes plus **all 28 Indian States and 8 Union Territories (36 regions)**.
2. Explains every scheme in simple, citizen-friendly Hindi with structured tables, interactive document checklists, step-by-step application guides, and an interactive **Eligibility Finder ("अपने लिए योजना खोजें")**.
3. Ranks well in Google Search (`hi-IN` SEO metadata, JSON-LD `GovernmentService` / `Article` / `FAQPage` / `BreadcrumbList`, `@astrojs/sitemap`, RSS, zero-CLS fast static HTML).
4. Looks distinct, editorial, and authoritative (warm ivory, deep civic indigo, saffron, emerald trust palette) with bespoke text-free editorial illustrations (`public/images/*.png`).
5. Runs **zero-touch daily automatic updates** in the cloud via GitHub Actions even when the user's PC is powered off, deploying automatically to Cloudflare Pages.
6. Is **AdSense-ready & policy-compliant** from Day 1 (Cloudflare Pages free tier permits commercial use & AdSense; mandatory Hindi legal pages; transparent `.gov.in` source attribution and independent-portal disclaimer; reserved clean `<AdSlot />` components + `ads.txt`).

## 2. Approaches Considered & Selected Architecture
- **Approach A (Selected): Astro Static Site Generator (SSG) + Tailwind CSS + GitHub Actions Daily Auto-Updater (`GEMINI_API_KEY`) + Cloudflare Pages Free**
  - *Why selected:* Generates ultra-fast static HTML pages for high SEO & rural mobile speed; Cloudflare Pages free tier allows AdSense & commercial sites with unmetered bandwidth (up to 500 builds/month); GitHub Actions updates repository data daily in the cloud even when the user's PC is off.
- **Approach B (Rejected for MVP): Next.js + Supabase DB + Admin Panel**
  - *Why skipped:* Unnecessary database upkeep/pause risk for a zero-touch automated portal.
- **Approach C (Rejected): Vercel Hobby Free + Live Browser RSS Fetching**
  - *Why skipped:* Vercel Hobby prohibits AdSense/commercial use; client-side RSS fails CORS and hurts Google SEO indexing.

## 3. Information Architecture & Routes
- `/` — Homepage: Hero with smart search + quick eligibility wizard trigger, "आज के ताज़ा अपडेट" ticker/feed, Category cards with editorial images, All-India & State highlights, Featured flagship schemes, Trust bar.
- `/yojana/` — Full schemes directory with live client-side filtering (Search + State + Category + Beneficiary Type).
- `/yojana/[slug]/` — Individual scheme guide: Quick Summary grid, Overview, Benefits table, Eligibility criteria, Interactive Document Checklist (persisted in `localStorage`), Step-by-step Apply instructions, FAQs accordion, Verified `.gov.in` source card, WhatsApp/Copy Share, Related schemes.
- `/rajya/` — Complete directory of all **28 States + 8 Union Territories + Central**, grouped by region.
- `/rajya/[slug]/` — Dedicated State/UT page listing state-specific initiatives, official state portal reference, and eligible central schemes available in that state.
- `/shreni/[slug]/` — Category pages (`kisan`, `mahila`, `chhatra`, `awas-ration`, `swasthya`, `rozgar-vyapar`, `pension-suraksha`).
- `/updates/` — Chronological "ताज़ा सरकारी अपडेट" timeline synced by the daily updater.
- `/khoj/` — Interactive "अपने लिए योजना खोजें" Eligibility Finder (State + Role + Age + Income/Category).
- Legal & Trust Pages (Hindi): `/hamare-baare-mein/`, `/sampark/`, `/privacy-policy/`, `/disclaimer/`, `/terms/`.
- Technical SEO & Monetization Files: `/sitemap-index.xml`, `/robots.txt`, `/rss.xml`, `/ads.txt`.

## 4. Data Model (`src/data/`)
- `src/data/states.json` — All 36 Indian States & UTs (`slug`, `nameHi`, `nameEn`, `type`: `state | ut`, `region`, `officialPortalUrl`, `portalNameHi`).
- `src/data/categories.json` — 7 primary categories (`slug`, `nameHi`, `descriptionHi`, `image`, `accent`).
- `src/data/schemes/*.json` — Validated scheme documents conforming to `SchemeSchema` (Zod):
  - `slug`, `titleHi`, `shortTitleHi`, `summaryHi`, `category`, `stateSlug` (`central` or state slug), `beneficiaries[]`, `status` (`active | upcoming | deadline-soon`), `benefitHighlightHi`, `publishedAt`, `updatedAt`, `lastVerifiedAt`, `officialUrl`, `sourceNameHi`, `image`, `overviewHi`, `benefitsTable[]`, `eligibilityHi[]`, `notEligibleHi[]`, `documentsHi[]`, `applyStepsHi[]`, `faqs[]`, `featured`.
- `src/data/updates.json` — Verified daily news/announcements linked to schemes or official `.gov.in` releases (`id`, `titleHi`, `summaryHi`, `publishedAt`, `sourceDomain`, `sourceUrl`, `category`, `stateSlug`, `schemeSlug?`).

## 5. Daily Cloud Auto-Updater (`scripts/daily-update.mjs` & `.github/workflows/daily-yojana-update.yml`)
- **Schedule:** Cron `30 0 * * *` (6:00 AM IST) and `30 12 * * *` (6:00 PM IST) + `workflow_dispatch`.
- **Sources:**
  1. Official PIB RSS feeds (Hindi & English)
  2. Official-domain filtered news RSS (`site:pib.gov.in OR site:myscheme.gov.in OR site:india.gov.in`)
- **Pipeline:**
  1. Fetch feeds with timeout, retry, and graceful per-source error isolation.
  2. Filter for citizen scheme relevance (keywords: yojana, scheme, subsidy, scholarship, kisan, pension, awas, ration, mudra, installment, portal, portal registration, benefit) and strict `.gov.in` / `.nic.in` source verification.
  3. Deduplicate against existing `schemes` and `updates` via canonical URL & normalized title similarity.
  4. Cap to max `3` new deep scheme additions + `6` verified update items per run (prevents AdSense "scaled content abuse").
  5. When `GEMINI_API_KEY` is present, call Gemini REST API with strict schema & anti-hallucination prompt (only facts from fetched source; official source URL preserved). When absent or quota-limited, skip AI generation cleanly and record verified Hindi feed updates without breaking existing files.
  6. Validate all output files via `SchemeSchema` / `UpdateSchema` (Zod) before writing; CI runs `npm test` and `npm run build` before committing & pushing.

## 6. Verification & Testing Strategy
- Unit & schema tests (`vitest`):
  - Data integrity tests verifying all 36 States/UTs exist, zero broken state/category references, all official URLs are `https://`, and every scheme matches `SchemeSchema` with rich non-empty Hindi sections.
  - Daily updater module tests covering `.gov.in` URL allowlisting, scheme relevance filtering, duplicate detection, Gemini JSON parsing & malformed-response fallback, and safe dry-run execution.
  - Build output verification tests confirming generated HTML includes Hindi metadata, JSON-LD schemas, `sitemap`, `robots.txt`, `ads.txt`, and all 36 state routes.
- End-to-end `npm run build` check and live browser inspection of local preview (`astro preview`).
