const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const pages = ['index.html', 'services.html', 'pricing.html', 'process.html', 'faq.html', 'about.html', 'partnerships.html', 'articles.html'];
const locales = ['', 'en/', 'zh-hans/'];
function attributes(raw) {
  return Object.fromEntries([...raw.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(match => [match[1].toLowerCase(), match[3]]));
}

test('GOOD and NEW use the matching color-coded badge styles in all three locales', () => {
  for (const locale of locales) for (const page of pages) {
    const file = path.join(root, locale, page);
    const html = fs.readFileSync(file, 'utf8');
    const nav = html.match(/<nav\b(?=[^>]*\bclass=["'][^"']*\bmain-nav\b[^"']*["'])[^>]*>([\s\S]*?)<\/nav\s*>/i);
    assert.ok(nav, `${locale}${page}: main navigation exists`);
    const links = [...nav[1].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)].map(match => ({
      href: attributes(match[1]).href || '',
      content: match[2]
    }));
    const benefits = links.filter(link => link.href.endsWith('#why-choose-us'));
    const blogs = links.filter(link => /(?:^|\/)articles\.html$/.test(link.href));
    assert.equal(benefits.length, 1, `${locale}${page}: one benefits navigation link`);
    assert.match(benefits[0].content, /^(?:服務優勢|服务优势|Why choose us)<span class="new-badge new-badge--good">GOOD<\/span>$/i,
      `${locale}${page}: GOOD badge sits beside the localized benefits label`);
    assert.equal(blogs.length, 1, `${locale}${page}: one blog navigation link`);
    assert.match(blogs[0].content, /<span class="new-badge new-badge--new">NEW<\/span>/,
      `${locale}${page}: NEW badge is preserved with its own modifier`);
  }
});

test('The old benefits pulse styling is gone and the shared badge palette is accessible and static', () => {
  const css = fs.readFileSync(path.join(root, 'css/fieldbook-v1.css'), 'utf8');
  assert.doesNotMatch(css, /benefits-link-pulse|\.main-nav\s+a\[href\$=["']#why-choose-us["']\]/i);
  assert.match(css, /\.new-badge\s*\{[^}]*animation:\s*none\s*;/i);
  assert.match(css, /\.new-badge--good\s*\{[^}]*background:\s*#e5f0eb;[^}]*border-color:\s*#bdd5c8;[^}]*color:\s*#245347;/i);
  assert.match(css, /\.new-badge--new\s*\{[^}]*background:\s*#fff0e2;[^}]*border-color:\s*#e6c5a8;[^}]*color:\s*#87461f;/i);
});

test('Pricing cards have no one-sided featured top rule and report cards use a tinted surface in all locales', () => {
  const css = fs.readFileSync(path.join(root, 'css/fieldbook-v1.css'), 'utf8');
  const featured = css.match(/body > main:not\(\.admin-main\) \.pricing-card\.featured\s*\{([^}]*)\}/i);
  assert.ok(featured, 'featured pricing card design rule exists');
  assert.doesNotMatch(featured[1], /border-top\s*:/i, 'new-build card no longer has a one-sided top line');
  assert.match(css, /\.pricing-report-grid\s*>\s*\.card\s*\{[^}]*background:\s*#ebece2/i,
    'report cards use a soft sage surface instead of white');
  for (const locale of locales) {
    const html = fs.readFileSync(path.join(root, locale, 'pricing.html'), 'utf8');
    assert.match(html, /class="card-grid pricing-report-grid"/, `${locale}pricing.html: report grid has its design hook`);
    assert.equal((html.match(/<div class="card fade-in">/g) || []).length, 5,
      `${locale}pricing.html: all five report cards remain present`);
  }
});
