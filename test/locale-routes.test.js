'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const seo = require('../lib/seo');
const { getLocale } = require('../lib/locale');

const repo = path.join(__dirname, '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yabo-locale-test-'));
const catalog = path.join(root, 'articles.json');
const unusualId = 'case /香港?&=#"<>%';
const records = [
  { id: unusualId, title: '原創驗樓文章 <安全>', content: '原創全文。', category: '知識分享', status: 'published' },
  { id: 'offer', title: '原創優惠', content: '優惠全文。', category: '最新優惠', status: 'published' },
  { id: 'draft', title: 'PRIVATE-DRAFT', content: 'PRIVATE-BODY', status: 'draft' }
];
function reset(items = records) { fs.writeFileSync(catalog, JSON.stringify(items)); }
reset();
process.env.DATA_DIR = root;
process.env.UPLOAD_DIR = path.join(root, 'uploads');
process.env.NODE_ENV = 'production';
process.env.ADMIN_PASSWORD = 'locale-test-password';
delete process.env.VERCEL;
delete process.env.ARTICLE_READ_WRITE_TOKEN;
delete process.env.BLOB_READ_WRITE_TOKEN;
const app = require('../server');
let server;
let base;
test.before(async function () {
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async function () {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(root, { recursive: true, force: true });
});
async function get(route, options = {}) {
  const response = await fetch(base + route, { redirect: 'manual', ...options });
  return { response, body: await response.text() };
}
function head(body) { return body.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)[1]; }
function links(body) {
  return [...body.matchAll(/<link\b[^>]*>/gi)].map(match => {
    const attributes = {};
    for (const attr of match[0].matchAll(/([\w-]+)=["']([^"']*)["']/g)) attributes[attr[1]] = attr[2];
    return attributes;
  });
}

function assertBenefitsNavigation(body, prefix, route) {
  const header = body.match(/<header\b[^>]*>([\s\S]*?)<\/header\s*>/i);
  assert.ok(header, `${route}: standard header is present`);
  const nav = [...header[1].matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav\s*>/gi)]
    .find(([, attrs]) => /\bclass=["'][^"']*\bmain-nav\b[^"']*["']/i.test(attrs));
  assert.ok(nav, `${route}: main navigation is present`);
  const anchors = [...nav[2].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)];
  const label = { '': '服務優勢', '/en': 'Why choose us', '/zh-hans': '服务优势' }[prefix];
  const matches = anchors.filter(([, , text]) => text.replace(/<span\b[^>]*class=["'][^"']*\bnew-badge\b[^"']*["'][^>]*>GOOD<\/span>/gi, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() === label);
  assert.equal(matches.length, 1, `${route}: exactly one localized benefits link`);
  assert.equal(anchors.indexOf(matches[0]), 2, `${route}: benefits immediately follows Services`);
  const current = new URL(route, base);
  const urls = anchors.map(([, attrs]) => {
    const href = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    assert.ok(href, `${route}: every main-nav anchor is navigable`);
    return new URL(href[1] ?? href[2], current);
  });
  const destinations = urls.map(url => url.pathname + url.hash);
  // A fragment-only homepage link also works at the byte-identical index.html alias.
  // Normalize only that benefits destination, never inner-page or other nav links.
  if (current.pathname === prefix + '/index.html' && urls[2].pathname === current.pathname) {
    destinations[2] = prefix + '/' + urls[2].hash;
  }
  assert.deepEqual(destinations, [
    prefix + '/', prefix + '/services.html', prefix + '/#why-choose-us',
    ...['pricing', 'process', 'articles', 'faq', 'about'].map(page => prefix + '/' + page + '.html'),
    prefix + '/partnerships.html',
    prefix + '/about.html#contact',
  ], `${route}: served header preserves all ten destinations and their order`);
  assert.equal(urls[2].origin, current.origin, `${route}: benefits stays on this site`);
  assert.equal(urls[2].search, '', `${route}: benefits links to the clean homepage fragment`);
  const partnershipsLabel = { '': '尋求合作', '/en': 'Partnerships', '/zh-hans': '寻求合作' }[prefix];
  const partnerships = anchors.filter(([, , text]) => text.replace(/<[^>]*>/g, '').trim() === partnershipsLabel);
  assert.equal(partnerships.length, 1, `${route}: exactly one localized partnerships link`);
  assert.equal(anchors.indexOf(partnerships[0]), 8, `${route}: partnerships is between About and booking`);
  assert.equal(urls[8].origin, current.origin, `${route}: partnerships stays on this site`);
  assert.equal(urls[8].search, '', `${route}: partnerships links to a clean dedicated page`);
}

test('all served normal templates and original article details retain localized benefits navigation', async function () {
  for (const prefix of ['', '/en', '/zh-hans']) {
    for (const suffix of seo.MARKETING_PATHS.concat(['/index.html', '/articles.html'])) {
      const route = prefix + suffix;
      const { response, body } = await get(route);
      assert.equal(response.status, 200, route);
      assertBenefitsNavigation(body, prefix, route);
    }
    for (const id of ['missing', 'draft']) {
      const route = prefix + '/articles.html?id=' + id;
      const { response, body } = await get(route);
      assert.equal(response.status, 404, route);
      assertBenefitsNavigation(body, prefix, route);
    }
  }
  const route = seo.articlePath(unusualId);
  const { response, body } = await get(route);
  assert.equal(response.status, 200);
  assertBenefitsNavigation(body, '', route);
});

test('original home aliases preserve exact checked-in bytes', async function () {
  const expected = fs.readFileSync(path.join(repo, 'index.html'));
  for (const route of ['/', '/index.html']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
  }
});

test('locale homes normalize to directories and all checked-in public pages are served unmodified', async function () {
  for (const key of ['en', 'zh-hans']) {
    const locale = getLocale(key);
    const redirect = await get(locale.prefix);
    assert.equal(redirect.response.status, 308);
    assert.equal(redirect.response.headers.get('location'), locale.prefix + '/');
    const queryRedirect = await get(locale.prefix + '?source=test');
    assert.equal(queryRedirect.response.headers.get('location'), locale.prefix + '/?source=test');
    for (const route of seo.MARKETING_PATHS.concat(['/index.html'])) {
      const file = route === '/' ? 'index.html' : route.slice(1);
      const result = await get(locale.prefix + route);
      assert.equal(result.response.status, 200, locale.prefix + route);
      assert.equal(result.response.headers.get('x-robots-tag'), null);
      assert.equal(result.body, fs.readFileSync(path.join(repo, key, file), 'utf8'));
      assert.match(result.body, new RegExp('<html[^>]*lang="' + locale.lang + '"'));
      const canonical = links(head(result.body)).filter(link => link.rel === 'canonical');
      assert.equal(canonical.length, 1);
      assert.equal(canonical[0].href, seo.CANONICAL_ORIGIN + locale.prefix + (route === '/index.html' ? '/' : route));
    }
  }
});

test('localized lists disclose untranslated original content and keep original article URLs and category enums', async function () {
  for (const key of ['en', 'zh-hans']) {
    const locale = getLocale(key);
    const { response, body } = await get(locale.prefix + '/articles.html?tracking=ignored');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), null);
    assert.match(body, /data-ssr="true" data-article-view="list"/);
    assert.ok(body.includes(locale.originalLanguage));
    assert.ok(body.includes(locale.readMore));
    assert.ok(body.includes('href="' + seo.escapeHtml(seo.articlePath(unusualId)) + '"'));
    assert.match(body, /<h3 lang="">原創驗樓文章 &lt;安全&gt;<\/h3>/);
    assert.match(body, /data-category="最新優惠"/);
    assert.match(body, /data-category="blog"/);
    assert.doesNotMatch(body, /PRIVATE-/);
    assert.equal((body.match(/src="[^\"]*\/articles\.js/g) || []).length, 1);
    assert.doesNotMatch(body, /const messages =|Traditional Chinese \(not translated\)|繁体中文（未翻译）/);
    assert.equal(links(head(body)).find(link => link.rel === 'canonical').href, seo.CANONICAL_ORIGIN + locale.prefix + '/articles.html');
  }
});

test('listing hreflang is reciprocal across editions; original detail has no fictional translated alternates', async function () {
  for (const prefix of ['', '/en', '/zh-hans']) {
    const result = await get(prefix + '/articles.html');
    const alternate = links(head(result.body)).filter(link => link.rel === 'alternate');
    assert.deepEqual(alternate.map(link => [link.hreflang, link.href]), [
      ['zh-Hant', seo.CANONICAL_ORIGIN + '/articles.html'],
      ['zh-Hans', seo.CANONICAL_ORIGIN + '/zh-hans/articles.html'],
      ['en', seo.CANONICAL_ORIGIN + '/en/articles.html'],
      ['x-default', seo.CANONICAL_ORIGIN + '/articles.html']
    ]);
  }
  const detail = await get(seo.articlePath(unusualId));
  assert.equal(detail.response.status, 200);
  assert.equal(links(head(detail.body)).filter(link => link.hreflang).length, 0);
  assert.equal(links(head(detail.body)).find(link => link.rel === 'canonical').href, seo.escapeHtml(seo.CANONICAL_ORIGIN + seo.articlePath(unusualId)));
  const switcher = detail.body.match(/<[^>]+class="language-switch"[^>]*>([\s\S]*?)<\/(?:nav|div)>/);
  assert.ok(switcher, 'real linked language picker in the original article');
  const items = [...switcher[1].matchAll(/<a [^>]*hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href]);
  assert.deepEqual(items, [['zh-Hant', seo.escapeHtml(seo.articlePath(unusualId))], ['en', '/en/articles.html'], ['zh-Hans', '/zh-hans/articles.html']]);
  assert.match(switcher[1], /個案描述以繁體中文提供/);
});

test('localized published details redirect only to the correctly encoded original ID', async function () {
  for (const prefix of ['/en', '/zh-hans']) {
    const { response } = await get(prefix + seo.articlePath(unusualId) + '&tracking=drop&next=https%3A%2F%2Fevil.test');
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), seo.articlePath(unusualId));
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('missing, draft and malformed localized detail IDs are translated 404/noindex without redirects', async function () {
  for (const key of ['en', 'zh-hans']) {
    const locale = getLocale(key);
    for (const query of ['id=missing', 'id=draft', 'id=', 'id=offer&id=draft', 'id[x]=offer']) {
      const { response, body } = await get(locale.prefix + '/articles.html?' + query);
      assert.equal(response.status, 404, query);
      assert.equal(response.headers.get('location'), null);
      assert.match(response.headers.get('x-robots-tag'), /noindex/);
      assert.match(body, /name="robots" content="noindex, follow"/);
      assert.ok(body.includes(locale.notFound));
      assert.ok(body.includes('href="' + locale.prefix + '/articles.html"'));
      assert.doesNotMatch(body, /PRIVATE-|original-language article|保留作者原文/);
      assert.equal(links(head(body)).filter(link => link.hreflang).length, 0);
    }
  }
});

test('localized empty lists stay 200/noindex and catalog failure stays translated 503/noindex', async function () {
  try {
    reset([]);
    const sitemap = await get('/sitemap.xml');
    assert.equal((sitemap.body.match(/<url>/g) || []).length, seo.MARKETING_PATHS.length * 3);
    assert.doesNotMatch(sitemap.body, /articles\.html/);
    for (const key of ['en', 'zh-hans']) {
      const locale = getLocale(key);
      const result = await get(locale.prefix + '/articles.html');
      assert.equal(result.response.status, 200);
      assert.match(result.response.headers.get('x-robots-tag'), /noindex/);
      assert.ok(result.body.includes(locale.empty));
      assertBenefitsNavigation(result.body, locale.prefix, locale.prefix + '/articles.html');
    }
    fs.writeFileSync(catalog, '{broken');
    for (const key of ['en', 'zh-hans']) {
      const locale = getLocale(key);
      const result = await get(locale.prefix + '/articles.html');
      assert.equal(result.response.status, 503);
      assert.match(result.response.headers.get('x-robots-tag'), /noindex/);
      assert.ok(result.body.includes(locale.unavailable));
      assert.doesNotMatch(result.body, /broken/);
      assertBenefitsNavigation(result.body, locale.prefix, locale.prefix + '/articles.html');
    }
  } finally { reset(); }
});

test('localized unknown and private paths use translated noindex 404s; deployment includes locale templates', async function () {
  for (const key of ['en', 'zh-hans']) {
    for (const suffix of ['/missing', '/not-found.html', '/data/articles.json', '/lib/seo.js', '/../lib/seo.js']) {
      const result = await get('/' + key + suffix);
      assert.equal(result.response.status, 404);
      assert.match(result.response.headers.get('x-robots-tag'), /noindex/);
      if (!suffix.includes('..')) assert.match(result.body, new RegExp('lang="' + getLocale(key).lang + '"'));
    }
  }
  const config = JSON.parse(fs.readFileSync(path.join(repo, 'vercel.json'), 'utf8'));
  assert.ok(config.functions['api/index.js'].includeFiles.includes('en/**'));
  assert.ok(config.functions['api/index.js'].includeFiles.includes('zh-hans/**'));
  // The bundled catalog may seed published editorial pieces; it must never seed drafts or hidden fields.
  assert.ok(config.functions['api/index.js'].includeFiles.includes('data/articles.json'));
  const seed = JSON.parse(fs.readFileSync(path.join(repo, 'data/articles.json'), 'utf8'));
  assert.ok(Array.isArray(seed));
  assert.equal(seo.publicArticles(seed).length, seed.length);
  const publicFields = new Set(['id', 'status', 'title', 'category', 'excerpt', 'date', 'image', 'images', 'content', 'createdAt']);
  for (const entry of seed) {
    assert.equal(entry.status, 'published');
    assert.ok(Object.keys(entry).every(key => publicFields.has(key)));
  }
});
