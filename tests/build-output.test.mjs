import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStates, loadAllSchemes } from '../src/lib/catalog.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

describe('Production Build Output Verification', () => {
  it('generates homepage, SEO files, legal pages, and editorial images', () => {
    expect(fs.existsSync(path.join(DIST_DIR, 'index.html'))).toBe(true);
    const homeHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
    expect(homeHtml).toContain('<html lang="hi"');
    expect(homeHtml).toContain('योजनासेतु');
    expect(homeHtml).toContain('application/ld+json');
    expect(homeHtml).toContain('displayDateHi');
    expect(homeHtml).toContain('आधिकारिक वेबसाइट');
    expect(homeHtml).toContain('<time datetime=');
    expect(homeHtml).toMatch(/<a[^>]+href="https:\/\/pmkisan\.gov\.in\/"[^>]+target="_blank"/);
    expect(homeHtml).toMatch(/ticker-track[\s\S]*दिसंबर 2026/);
    expect(homeHtml).toContain(
      '<meta name="google-site-verification" content="6C7OqSN3EocwoVAAnO5_vU7hapgtlfNh5-A-a96DbJo">'
    );

    const requiredFiles = [
      'sitemap-index.xml',
      'robots.txt',
      'ads.txt',
      'rss.xml',
      'favicon.svg',
      'khoj/index.html',
      'updates/index.html',
      'rajya/index.html',
      'yojana/index.html',
      'hamare-baare-mein/index.html',
      'sampark/index.html',
      'privacy-policy/index.html',
      'disclaimer/index.html',
      'terms/index.html',
      'images/hero-yojana-setu.jpg',
      'images/cat-kisan.jpg',
      'images/cat-mahila.jpg',
      'images/cat-student.jpg',
      'images/cat-awas.jpg',
      'images/cat-health.jpg',
      'images/cat-business.jpg',
      'images/cat-pension.jpg',
      'images/og-default.jpg'
    ];

    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(DIST_DIR, rel)), `Missing dist/${rel}`).toBe(true);
    }
  });

  it('builds dedicated HTML pages for all 36 states & union territories', async () => {
    const states = await loadStates();
    expect(states).toHaveLength(36);
    for (const st of states) {
      const stateHtmlPath = path.join(DIST_DIR, 'rajya', st.slug, 'index.html');
      expect(fs.existsSync(stateHtmlPath), `Missing state page ${st.slug}`).toBe(true);
      const html = fs.readFileSync(stateHtmlPath, 'utf8');
      expect(html).toContain(st.nameHi);
      expect(html).toContain(st.officialPortalUrl);
    }
  });

  it('builds every scheme page with GovernmentService and FAQPage JSON-LD', async () => {
    const schemes = await loadAllSchemes();
    for (const sc of schemes) {
      const schemeHtmlPath = path.join(DIST_DIR, 'yojana', sc.slug, 'index.html');
      expect(fs.existsSync(schemeHtmlPath), `Missing scheme page ${sc.slug}`).toBe(true);
      const html = fs.readFileSync(schemeHtmlPath, 'utf8');
      expect(html).toContain(sc.titleHi);
      expect(html).toContain('GovernmentService');
      expect(html).toContain('FAQPage');
      expect(html).toContain(sc.officialUrl);
    }
  });
});
