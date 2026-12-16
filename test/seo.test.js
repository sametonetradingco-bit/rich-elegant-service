'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const seo = require('../lib/seo');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yabo-seo-test-'));
const dataDir = path.join(root, 'data');
const catalog = path.join(dataDir, 'articles.json');
fs.mkdirSync(dataDir);
const unusualId = 'case/&?"\'<>香港';
const records = [
  { id: unusualId, title: '驗樓 <script>alert("x")</script> & 資訊', content: '第一段 <img src=x onerror=alert(1)>\n\n第二段：窗戶檢查。', excerpt: '摘要 " & <測試>', category: '網誌', status: 'published', image: 'javascript:alert(1)', images: ['//evil.test/x', '/data/articles.json', '/assets/logo-icon.jpeg'], date: '2026-12-09', secret: 'PRIVATE-EXTRA-FIELD' },
  { id: 'offer-1', title: '屋苑驗樓優惠', content: '公開驗樓優惠詳情。', category: '最新優惠', status: 'published', image: '/assets/logo-full.jpeg' },
  { id: 'draft-secret', title: 'PRIVATE-DRAFT-TITLE', content: 'PRIVATE-DRAFT-BODY', status: 'draft' },
  { id: 'unknown-status', title: 'PRIVATE-UNKNOWN', content: 'PRIVATE-UNKNOWN-BODY', status: 'archived' },
  { id: 'empty', title: 'EMPTY-NOT-PUBLISHED-CONTENT', content: ' ', status: 'published' },
  { id: '\ud800', title: 'INVALID-ID', content: 'Invalid surrogate ID', status: 'published' }
];
function resetCatalog(items = records) { fs.writeFileSync(catalog, JSON.stringify(items)); }
resetCatalog();
process.env.DATA_DIR = dataDir;
process.env.UPLOAD_DIR = path.join(root, 'uploads');
process.env.NODE_ENV = 'production';
process.env.ADMIN_PASSWORD = 'seo-test-password';
delete process.env.VERCEL;
delete process.env.ARTICLE_READ_WRITE_TOKEN;
delete process.env.BLOB_READ_WRITE_TOKEN;
const app = require('../server');
let server;
let base;

test.before(async function () {
  server = app.listen(0);
  await new Promise(function (resolve) { server.once('listening', resolve); });
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async function () {
  await new Promise(function (resolve) { server.close(resolve); });
  fs.rmSync(root, { recursive: true, force: true });
});
async function get(route, headers = {}) {
  const response = await fetch(base + route, { headers });
  return { response, body: await response.text() };
}
function metadata(body, property, value) {
  return body.includes('<meta ' + property + '="' + value + '"');
}
function assertNoPrivate(body) {
  assert.doesNotMatch(body, /PRIVATE-|draft-secret|unknown-status|EMPTY-NOT|INVALID-ID/);
}

test('robots allows discovery of noindex responses and public assets', async function () {
  const { response, body } = await get('/robots.txt');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/plain/);
  assert.equal(body, 'User-agent: *\nAllow: /\n\nSitemap: ' + seo.CANONICAL_ORIGIN + '/sitemap.xml\n');
  assert.doesNotMatch(body, /Disallow/);
  for (const route of ['/css/style.css', '/js/articles.js', '/assets/favicon.svg']) {
    assert.equal((await get(route)).response.status, 200);
  }
});

test('valid escaped sitemap includes precisely marketing and substantive published URLs', async function () {
  const { response, body } = await get('/sitemap.xml', { Host: 'untrusted.example' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/xml/);
  assert.match(body, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  const locations = Array.from(body.matchAll(/<loc>([^<]+)<\/loc>/g), function (match) { return match[1]; });
  const marketing = ['', '/zh-hans', '/en'].flatMap(function (prefix) { return seo.MARKETING_PATHS.map(function (route) { return prefix + route; }); });
  assert.deepEqual(locations, marketing.concat(['/articles.html', '/zh-hans/articles.html', '/en/articles.html', seo.articlePath(unusualId), seo.articlePath('offer-1')]).map(function (route) { return seo.escapeHtml(seo.CANONICAL_ORIGIN + route); }));
  assert.equal((body.match(/<url>/g) || []).length, seo.MARKETING_PATHS.length * 3 + 5);
  assertNoPrivate(body);
  assert.doesNotMatch(body, /untrusted\.example|index\.html|admin|\/api\//);
});

test('article index has visible crawlable safe published cards and one metadata set', async function () {
  const { response, body } = await get('/articles.html?tracking=anything');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), null);
  assert.match(body, /data-ssr="true" data-article-view="list"/);
  assert.match(body, /class="article-card" data-category="blog"/);
  assert.match(body, /class="article-card" data-category="最新優惠"/);
  assert.ok(body.includes('href="' + seo.escapeHtml(seo.articlePath(unusualId)) + '"'));
  assert.match(body, /驗樓 &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; 資訊/);
  assert.match(body, /<title>香港住宅驗樓個案相簿｜雅博工程公司<\/title>/);
  assert.equal((body.match(/rel="alternate" hreflang=/g) || []).length, 4);
  assert.ok(body.includes('<link rel="canonical" href="' + seo.CANONICAL_ORIGIN + '/articles.html">'));
  assert.equal((body.match(/<title>/g) || []).length, 1);
  assert.equal((body.match(/name="description"/g) || []).length, 1);
  assert.equal((body.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(metadata(body, 'name', 'robots'));
  assertNoPrivate(body);
  assert.doesNotMatch(body, /javascript:|<script>alert|<img src=x/);
});

test('published detail is visible before JS with item metadata, canonical and safe full content', async function () {
  const { response, body } = await get(seo.articlePath(unusualId) + '&tracking=ignored');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), null);
  assert.match(body, /data-article-view="detail"/);
  assert.match(body, /<div id="article-detail" class="article-detail">/);
  assert.ok(body.includes('<h1>' + seo.escapeHtml(records[0].title) + '</h1>'));
  assert.equal((body.match(/<h1>/g) || []).length, 1);
  assert.ok(!body.includes('<h2>' + seo.escapeHtml(records[0].title) + '</h2>'));
  assert.match(body, /href="articles.html">← 返回檢驗個案/);
  assert.match(body, /第二段：窗戶檢查。/);
  assert.match(body, /第一段 &lt;img src=x onerror=alert\(1\)&gt;/);
  assert.ok(body.includes('<link rel="canonical" href="' + seo.escapeHtml(seo.CANONICAL_ORIGIN + seo.articlePath(unusualId)) + '">'));
  assert.ok(body.includes('<meta property="og:type" content="article">'));
  for (const property of ['og:title', 'og:description', 'og:url', 'og:image']) {
    assert.equal((body.match(new RegExp('property="' + property + '"', 'g')) || []).length, 1);
  }
  for (const name of ['twitter:title', 'twitter:description', 'twitter:image', 'twitter:card']) {
    assert.equal((body.match(new RegExp('name="' + name + '"', 'g')) || []).length, 1);
  }
  assert.ok(body.includes('<meta name="twitter:title" content="' + seo.escapeHtml(records[0].title + ' | 雅博工程公司') + '">'));
  assert.ok(body.includes('<meta name="twitter:description" content="' + seo.escapeHtml(records[0].excerpt) + '">'));
  assertNoPrivate(body);
  assert.doesNotMatch(body, /javascript:|evil\.test|\/data\/articles\.json|<img src=x/);
});

test('unknown, draft, empty and malformed IDs are 404/noindex without private data even with admin cookie', async function () {
  const login = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'seo-test-password' }) });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const adminList = await get('/api/articles', { Cookie: cookie });
  assert.deepEqual(JSON.parse(adminList.body), records);
  const adminDetail = await get('/api/articles/draft-secret', { Cookie: cookie });
  assert.deepEqual(JSON.parse(adminDetail.body), records[2]);
  for (const query of ['id=missing', 'id=draft-secret', 'id=empty', 'id=unknown-status', 'id=', 'id=offer-1&id=draft-secret', 'id[x]=offer-1', 'id=%3Cscript%3E']) {
    const { response, body } = await get('/articles.html?' + query, { Cookie: cookie });
    assert.equal(response.status, 404, query);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    assert.match(body, /name="robots" content="noindex, follow"/);
    assert.match(body, /data-article-view="not-found"/);
    assertNoPrivate(body);
  }
  const list = await get('/articles.html', { Cookie: cookie });
  const sitemap = await get('/sitemap.xml', { Cookie: cookie });
  assertNoPrivate(list.body);
  assertNoPrivate(sitemap.body);
});

test('public API uses safe published-only projection without arbitrary private properties', async function () {
  const { response, body } = await get('/api/articles');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('x-robots-tag'), /noindex/);
  const items = JSON.parse(body);
  assert.deepEqual(items.map(function (item) { return item.id; }), [unusualId, 'offer-1']);
  assertNoPrivate(body);
  assert.equal(items[0].image, '');
  assert.equal(items[0].images.length, 1);
  assert.equal((await get('/api/articles/draft-secret')).response.status, 404);
});

test('published inspection cases project only safe fields, group by normalized estate and allow empty descriptions', async function () {
  const cases = [
    { id: 'estate-case-1', type: 'inspection_case', title: '青衣花園', estateName: '青衣花園', description: '', content: '', status: 'published', images: ['https://i.public.blob.vercel-storage.com/case-1.jpg', 'javascript:alert(1)'], date: '2026-12-14', privateNote: 'PRIVATE-CASE-NOTE' },
    { id: 'estate-case-2', type: 'inspection_case', title: '青衣 花園', estateName: '青衣 花園', description: '驗樓相片及位置記錄。', content: '不應以一般文章內容欄公開。', status: 'published', images: ['/uploads/case-2.jpg'], date: '2026-12-13' },
    { id: 'draft-case', type: 'inspection_case', title: '私人草稿屋苑', estateName: '私人草稿屋苑', description: 'PRIVATE-DRAFT-CASE', status: 'draft', images: [] }
  ];
  try {
    resetCatalog(records.concat(cases));
    const api = await get('/api/articles');
    const publicCases = JSON.parse(api.body).filter(function (item) { return item.type === 'inspection_case'; });
    assert.equal(publicCases.length, 2);
    assert.deepEqual(publicCases[0].images, ['https://i.public.blob.vercel-storage.com/case-1.jpg']);
    assert.equal(publicCases[0].description, '');
    assert.equal(publicCases[0].estateKey, '青衣花園');
    assert.deepEqual(Object.keys(publicCases[0]).sort(), ['category', 'content', 'date', 'description', 'estateKey', 'estateName', 'excerpt', 'id', 'image', 'images', 'status', 'title', 'type'].sort());
    assertNoPrivate(api.body);

    const listing = await get('/articles.html');
    assert.equal(listing.response.status, 200);
    assert.match(listing.body, /data-estate-key="青衣花園"/);
    assert.match(listing.body, /2 個案 · 2 張相片/);
    assert.match(listing.body, /驗樓個案相片/);
    assert.doesNotMatch(listing.body, /javascript:|PRIVATE-CASE|PRIVATE-DRAFT-CASE/);
    assert.equal((listing.body.match(/class="case-estate"/g) || []).length, 1, 'spacing and case variants collapse into one estate group');

    const sitemap = await get('/sitemap.xml');
    assert.equal(sitemap.response.status, 200);
    assert.match(sitemap.body, /\/articles\.html<\/loc>/, 'keep the case album listing URL');
    assert.doesNotMatch(sitemap.body, /estate-case-1|estate-case-2/, 'omit thin inspection-case detail URLs');

    const selected = await get('/articles.html?estate=' + encodeURIComponent('青衣花園'));
    assert.equal(selected.response.status, 200);
    assert.match(selected.body, /data-estate-key="青衣花園" open/);
    const detail = await get('/articles.html?id=estate-case-1');
    assert.equal(detail.response.status, 200);
    assert.match(detail.body, /<meta name="description" content="按屋苑瀏覽香港住宅驗樓個案相片，了解雅博的實地檢驗記錄。">/);
    assert.doesNotMatch(detail.body, /相片只展示已獲授權公開的住宅檢驗個案/);
    assert.match(detail.body, /class="case-detail-gallery"/);
    assert.doesNotMatch(detail.body, /class="case-description article-copy"/);
    const missing = await get('/articles.html?estate=missing-estate');
    assert.equal(missing.response.status, 404);
    assert.match(missing.response.headers.get('x-robots-tag'), /noindex/);
  } finally { resetCatalog(); }
});

test('admin can save a case with no description, but published cases need a photo', async function () {
  try {
    resetCatalog();
    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'seo-test-password' })
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const send = function (payload) {
      return fetch(base + '/api/articles', {
        method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    };
    const invalid = await send({ type: 'inspection_case', estateName: '晴朗邨', description: '', images: [], status: 'published' });
    assert.equal(invalid.status, 400);
    assert.match((await invalid.json()).error, /至少上傳一張相片/);

    const saved = await send({ type: 'inspection_case', estateName: '晴朗邨', description: '', images: ['https://i.public.blob.vercel-storage.com/estate-case.jpg'], status: 'published' });
    assert.equal(saved.status, 200);
    const savedBody = await saved.json();
    assert.equal(savedBody.article.type, 'inspection_case');
    assert.equal(savedBody.article.estateKey, '晴朗邨');
    assert.equal(savedBody.article.description, '');
    const publicList = await get('/api/articles');
    assert.ok(JSON.parse(publicList.body).some(function (item) { return item.id === savedBody.article.id && item.type === 'inspection_case'; }));
  } finally { resetCatalog(); }
});

test('estate albums follow estate then photo workflow and publish a safe multi-photo gallery', async function () {
  try {
    resetCatalog();
    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'seo-test-password' })
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
    assert.equal((await fetch(base + '/api/estates')).status, 401, 'estate management is admin-only');

    const created = await fetch(base + '/api/estates', {
      method: 'POST', headers, body: JSON.stringify({ estateName: '測試屋苑', description: '相簿說明', status: 'draft' })
    });
    assert.equal(created.status, 201);
    const album = (await created.json()).album;
    assert.equal(album.type, 'inspection_estate');

    const firstBatch = await fetch(base + '/api/estates/' + album.id + '/photos', {
      method: 'POST', headers,
      body: JSON.stringify({ images: ['https://i.public.blob.vercel-storage.com/test-1.jpg', 'https://i.public.blob.vercel-storage.com/test-2.jpg'] })
    });
    assert.equal(firstBatch.status, 201);
    assert.equal((await firstBatch.json()).photos.length, 2);
    let publicItems = JSON.parse((await get('/api/articles')).body);
    assert.equal(publicItems.some(function (item) { return item.estateName === '測試屋苑'; }), false, 'draft albums and photos stay private');
    assert.equal(publicItems.some(function (item) { return item.type === 'inspection_estate' || item.type === 'inspection_photo'; }), false);

    let adminAlbums = await fetch(base + '/api/estates', { headers: { Cookie: cookie } }).then(function (response) { return response.json(); });
    let adminAlbum = adminAlbums.find(function (item) { return item.id === album.id; });
    assert.equal(adminAlbum.photoCount, 2);
    const published = await fetch(base + '/api/estates/' + album.id, {
      method: 'PUT', headers,
      body: JSON.stringify({ status: 'published', updatedAt: adminAlbum.updatedAt })
    });
    assert.equal(published.status, 200);

    publicItems = JSON.parse((await get('/api/articles')).body);
    let projected = publicItems.find(function (item) { return item.id === 'estate-album:' + album.id; });
    assert.ok(projected);
    assert.equal(projected.description, '相簿說明');
    assert.deepEqual(projected.images, ['https://i.public.blob.vercel-storage.com/test-1.jpg', 'https://i.public.blob.vercel-storage.com/test-2.jpg']);
    assert.deepEqual(Object.keys(projected).sort(), ['category', 'content', 'date', 'description', 'estateKey', 'estateName', 'excerpt', 'id', 'image', 'images', 'status', 'title', 'type'].sort());
    assertNoPrivate(JSON.stringify(projected));
    const listing = await get('/articles.html?estate=' + encodeURIComponent('測試屋苑'));
    assert.equal(listing.response.status, 200);
    assert.match(listing.body, /data-estate-key="測試屋苑" open/);
    assert.match(listing.body, /相簿說明/);
    assert.equal((listing.body.match(/class="case-photo-grid"/g) || []).length, 1);
    const detail = await get('/articles.html?id=' + encodeURIComponent(projected.id));
    assert.equal(detail.response.status, 200);
    assert.match(detail.body, /class="case-detail-gallery"/);
    assert.match(detail.body, /test-1\.jpg/);
    assert.match(detail.body, /相簿說明/);

    const secondBatch = await fetch(base + '/api/estates/' + album.id + '/photos', {
      method: 'POST', headers, body: JSON.stringify({ images: ['https://i.public.blob.vercel-storage.com/test-3.jpg'] })
    });
    assert.equal(secondBatch.status, 201);
    projected = JSON.parse((await get('/api/articles')).body).find(function (item) { return item.id === 'estate-album:' + album.id; });
    assert.equal(projected.images.length, 3, 'later uploads append to the same estate album');

    adminAlbums = await fetch(base + '/api/estates', { headers: { Cookie: cookie } }).then(function (response) { return response.json(); });
    adminAlbum = adminAlbums.find(function (item) { return item.id === album.id; });
    const paused = await fetch(base + '/api/estates/' + album.id, {
      method: 'PUT', headers,
      body: JSON.stringify({ status: 'draft', updatedAt: adminAlbum.updatedAt })
    });
    assert.equal(paused.status, 200);
    assert.equal(JSON.parse((await get('/api/articles')).body).some(function (item) { return item.id === 'estate-album:' + album.id; }), false);
  } finally { resetCatalog(); }
});

test('estate albums can be edited and freely switched between draft and published', async function () {
  try {
    resetCatalog();
    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'seo-test-password' })
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
    const created = await fetch(base + '/api/estates', {
      method: 'POST', headers,
      body: JSON.stringify({ estateName: '待修改屋苑', description: '原描述', status: 'draft' })
    });
    assert.equal(created.status, 201);
    const album = (await created.json()).album;
    const update = function (id, payload) {
      return fetch(base + '/api/estates/' + encodeURIComponent(id), {
        method: 'PUT', headers, body: JSON.stringify(payload)
      });
    };
    const adminAlbum = async function () {
      const albums = await fetch(base + '/api/estates', { headers: { Cookie: cookie } }).then(function (response) { return response.json(); });
      return albums.find(function (item) { return item.id === album.id; });
    };

    let current = await adminAlbum();
    const publishedEmpty = await update(album.id, {
      estateName: '修改後屋苑', description: '新描述', status: 'published', updatedAt: current.updatedAt
    });
    assert.equal(publishedEmpty.status, 200, 'an empty album may switch to published');
    current = await adminAlbum();
    assert.equal(current.estateName, '修改後屋苑');
    assert.equal(current.description, '新描述');
    assert.equal(current.status, 'published');
    assert.equal(JSON.parse((await get('/api/articles')).body).some(function (item) { return item.id === 'estate-album:' + album.id; }), false,
      'an empty published album has no public gallery until it has a photo');

    const photo = await fetch(base + '/api/estates/' + album.id + '/photos', {
      method: 'POST', headers, body: JSON.stringify({ images: ['https://i.public.blob.vercel-storage.com/editable-estate.jpg'] })
    });
    assert.equal(photo.status, 201);
    let publicAlbum = JSON.parse((await get('/api/articles')).body).find(function (item) { return item.id === 'estate-album:' + album.id; });
    assert.ok(publicAlbum);
    assert.equal(publicAlbum.estateName, '修改後屋苑');
    assert.equal(publicAlbum.description, '新描述');

    current = await adminAlbum();
    const drafted = await update(album.id, { status: 'draft', updatedAt: current.updatedAt });
    assert.equal(drafted.status, 200);
    assert.equal(JSON.parse((await get('/api/articles')).body).some(function (item) { return item.id === 'estate-album:' + album.id; }), false);
    current = await adminAlbum();
    const republished = await update(album.id, { status: 'published', updatedAt: current.updatedAt });
    assert.equal(republished.status, 200);
    publicAlbum = JSON.parse((await get('/api/articles')).body).find(function (item) { return item.id === 'estate-album:' + album.id; });
    assert.ok(publicAlbum, 'the album can be switched back to published');
  } finally { resetCatalog(); }
});

test('existing published cases appear as estates and can be continued without destructive migration', async function () {
  const legacy = {
    id: 'legacy-case-1', type: 'inspection_case', title: '舊屋苑', estateName: '舊屋苑', description: '',
    content: '', status: 'published', images: ['https://i.public.blob.vercel-storage.com/legacy-1.jpg'], date: '2026-12-13'
  };
  try {
    resetCatalog(records.concat([legacy]));
    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'seo-test-password' })
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
    const estates = await fetch(base + '/api/estates', { headers: { Cookie: cookie } }).then(function (response) { return response.json(); });
    const legacyAlbum = estates.find(function (item) { return item.estateName === '舊屋苑'; });
    assert.equal(legacyAlbum.id, 'legacy:舊屋苑');
    assert.equal(legacyAlbum.photoCount, 1);
    const appended = await fetch(base + '/api/estates/' + encodeURIComponent(legacyAlbum.id) + '/photos', {
      method: 'POST', headers, body: JSON.stringify({ images: ['https://i.public.blob.vercel-storage.com/legacy-2.jpg'] })
    });
    assert.equal(appended.status, 201);
    const list = await get('/articles.html?estate=' + encodeURIComponent('舊屋苑'));
    assert.equal(list.response.status, 200);
    assert.equal((list.body.match(/class="case-estate"/g) || []).length, 1);
    assert.match(list.body, /2 張相片/);
    const saved = JSON.parse(fs.readFileSync(catalog, 'utf8'));
    assert.ok(saved.some(function (item) { return item.id === 'legacy-case-1'; }), 'legacy case record is retained');
    assert.ok(saved.some(function (item) { return item.type === 'inspection_estate' && item.estateName === '舊屋苑'; }));
  } finally { resetCatalog(); }
});

test('legacy estate metadata and publication status can be edited without deleting its cases', async function () {
  const legacy = {
    id: 'legacy-edit-case', type: 'inspection_case', title: '舊格式屋苑', estateName: '舊格式屋苑', description: '舊案例描述',
    content: '舊案例描述', status: 'published', images: ['https://i.public.blob.vercel-storage.com/legacy-edit.jpg'], date: '2026-12-13'
  };
  try {
    resetCatalog(records.concat([legacy]));
    const login = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'seo-test-password' })
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
    const albums = await fetch(base + '/api/estates', { headers: { Cookie: cookie } }).then(function (response) { return response.json(); });
    const legacyAlbum = albums.find(function (item) { return item.estateName === '舊格式屋苑'; });
    const edited = await fetch(base + '/api/estates/' + encodeURIComponent(legacyAlbum.id), {
      method: 'PUT', headers,
      body: JSON.stringify({ estateName: '修改後舊屋苑', description: '屋苑相簿描述', status: 'draft' })
    });
    assert.equal(edited.status, 200);
    const promoted = (await edited.json()).album;
    assert.notEqual(promoted.id, legacyAlbum.id);
    assert.equal(promoted.estateName, '修改後舊屋苑');
    assert.equal(promoted.description, '屋苑相簿描述');
    assert.equal(promoted.status, 'draft');

    let stored = JSON.parse(fs.readFileSync(catalog, 'utf8'));
    let storedCase = stored.find(function (item) { return item.id === 'legacy-edit-case'; });
    assert.ok(storedCase, 'legacy case record is retained');
    assert.equal(storedCase.estateName, '修改後舊屋苑');
    assert.equal(storedCase.title, '修改後舊屋苑');
    assert.equal(storedCase.status, 'draft');
    assert.equal(JSON.parse((await get('/api/articles')).body).some(function (item) { return item.id === 'legacy-edit-case'; }), false);

    const updatedAlbums = await fetch(base + '/api/estates', { headers: { Cookie: cookie } }).then(function (response) { return response.json(); });
    const current = updatedAlbums.find(function (item) { return item.id === promoted.id; });
    const republished = await fetch(base + '/api/estates/' + encodeURIComponent(promoted.id), {
      method: 'PUT', headers,
      body: JSON.stringify({ status: 'published', updatedAt: current.updatedAt })
    });
    assert.equal(republished.status, 200);
    stored = JSON.parse(fs.readFileSync(catalog, 'utf8'));
    storedCase = stored.find(function (item) { return item.id === 'legacy-edit-case'; });
    assert.equal(storedCase.status, 'published');
    const publicCases = JSON.parse((await get('/api/articles')).body);
    assert.ok(publicCases.some(function (item) { return item.id === 'legacy-edit-case' && item.estateName === '修改後舊屋苑'; }));
  } finally { resetCatalog(); }
});

test('empty and unavailable catalog preserve marketing discovery without indexing an empty list', async function () {
  try {
    resetCatalog(records.filter(function (item) { return item.status !== 'published'; }));
    let sitemap = await get('/sitemap.xml');
    assert.equal((sitemap.body.match(/<url>/g) || []).length, seo.MARKETING_PATHS.length * 3);
    assert.doesNotMatch(sitemap.body, /articles\.html/);
    const empty = await get('/articles.html');
    assert.equal(empty.response.status, 200);
    assert.match(empty.response.headers.get('x-robots-tag'), /noindex/);
    assert.match(empty.body, /暫未有已發佈檢驗個案/);
    assert.doesNotMatch(empty.body, /rel="alternate" hreflang=/,
      'an empty noindex article list must not advertise hreflang targets');
    fs.writeFileSync(catalog, '{broken private storage data');
    sitemap = await get('/sitemap.xml');
    assert.equal(sitemap.response.status, 200);
    assert.equal((sitemap.body.match(/<url>/g) || []).length, seo.MARKETING_PATHS.length * 3);
    assert.doesNotMatch(sitemap.body, /broken|private storage/);
    for (const route of ['/articles.html', '/articles.html?id=offer-1']) {
      const unavailable = await get(route);
      assert.equal(unavailable.response.status, 503);
      assert.match(unavailable.response.headers.get('x-robots-tag'), /noindex/);
      assert.match(unavailable.body, /data-article-view="unavailable"/);
      assert.doesNotMatch(unavailable.body, /broken|private storage/);
    }
  } finally { resetCatalog(); }
});


test('three dedicated inspection service pages are crawlable in all locales with localized metadata, links and Service schema', async function () {
  const pages = [
    ['/new-flat-inspection.html', '新樓驗樓服務', 'new flat handover inspection', '新楼验楼', '新楼验楼'],
    ['/resale-property-inspection.html', '二手樓驗樓', 'resale property inspection', '二手楼验楼', '二手楼验楼'],
    ['/renovation-inspection.html', '裝修完工驗收', 'renovation completion inspection', '装修验收', '装修验收']
  ];
  for (const [path, traditionalIntent, englishIntent, simplifiedIntent, simplifiedServiceType] of pages) {
    for (const [prefix, intent] of [['', traditionalIntent], ['/en', englishIntent], ['/zh-hans', simplifiedIntent]]) {
      const route = prefix + path;
      const { response, body } = await get(route);
      assert.equal(response.status, 200, route);
      assert.match(body, new RegExp('<title>[^<]*' + intent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^<]*</title>', 'i'));
      assert.match(body, /<h1>[\s\S]+?<\/h1>/);
      assert.match(body, /<link\b(?=[^>]*rel="canonical")(?=[^>]*href="https:\/\/website-virid-eta-qxoixeg218\.vercel\.app)/);
      assert.match(body, /property="og:title"/);
      assert.match(body, /name="twitter:description"/);
      const graphMatch = body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert.ok(graphMatch, route + ': JSON-LD exists');
      const graph = JSON.parse(graphMatch[1])['@graph'];
      const service = graph.find(node => node['@type'] === 'Service');
      assert.ok(service, route + ': Service schema exists');
      assert.equal(service.url, seo.CANONICAL_ORIGIN + route);
      assert.equal(service.name, body.match(/<h1>([\s\S]*?)<\/h1>/)[1]);
      if (prefix === '/zh-hans') assert.equal(service.serviceType, simplifiedServiceType);
      assert.ok(service.description);
      assert.ok(body.includes('pricing.html'));
      assert.ok(body.includes('wa.me/85291843154'));
    }
  }
});

test('admin/API and all 404 responses carry noindex, without blocking marketing', async function () {
  for (const route of ['/admin', '/admin/', '/admin/settings', '/api/health', '/api/auth/session', '/api', '/admin-does-not-exist', '/does-not-exist', '/not-found.html', '/data/articles.json']) {
    const { response } = await get(route);
    assert.match(response.headers.get('x-robots-tag'), /noindex/, route);
  }
  for (const route of seo.MARKETING_PATHS.concat(['/index.html'])) {
    const { response } = await get(route);
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.get('x-robots-tag'), null, route);
  }
});
