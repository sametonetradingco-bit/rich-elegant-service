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

test('The benefits navigation item uses a GOOD badge like the blog NEW badge in all three locales', () => {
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
    assert.match(benefits[0].content, /^(?:服務優勢|服务优势|Why choose us)<span class="new-badge">GOOD<\/span>$/i,
      `${locale}${page}: GOOD badge sits beside the localized benefits label`);
    assert.equal(blogs.length, 1, `${locale}${page}: one blog navigation link`);
    assert.match(blogs[0].content, /<span class="new-badge">NEW<\/span>/,
      `${locale}${page}: existing NEW badge is preserved`);
  }
});

test('The old benefits pulse styling is gone and the shared badge remains static', () => {
  const css = fs.readFileSync(path.join(root, 'css/fieldbook-v1.css'), 'utf8');
  assert.doesNotMatch(css, /benefits-link-pulse|\.main-nav\s+a\[href\$=["']#why-choose-us["']\]/i);
  assert.doesNotMatch(css, /\.main-nav\s+a\[href\$=["']#why-choose-us["']\]::before/i);
  assert.match(css, /\.new-badge\s*\{[^}]*animation:\s*none\s*;/i);
});
