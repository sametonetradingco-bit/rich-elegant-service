'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const editions = [
  ['articles.html', '檢驗個案'],
  ['en/articles.html', 'Inspection cases'],
  ['zh-hans/articles.html', '验房案例']
];

test('inspection-case listings show estate albums without blog or offer filters in all languages', function () {
  for (const [file, caseLabel] of editions) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(html, /class="article-filters"/, file + ' has no category controls');
    assert.doesNotMatch(html, /data-category="(?:cases|blog|offers|最新優惠)"/, file + ' has no category filter buttons');
    assert.match(html, /<div\b(?=[^>]*\bid="case-list")(?=[^>]*\bclass="case-estate-list")[^>]*>/);
    assert.match(html, new RegExp('<h1>.*' + caseLabel + '.*<\\/h1>'));
    assert.match(html, /inspection-cases-v1\.css\?v=20261214-case-surface/);
    assert.doesNotMatch(html, /class="articles-note"/, file + ' has no case-photo permission note');
  }

  for (const file of ['index.html', 'en/index.html', 'zh-hans/index.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(html, /class="article-filters"/, file + ' has no homepage category controls');
    assert.match(html, /id="home-article-list"/);
    assert.doesNotMatch(html, /class="articles-note"/, file + ' has no case-photo permission note');
  }
});

test('homepage case aggregator uses only published estate records and creates estate-level deep links', function () {
  const script = fs.readFileSync(path.join(root, 'js/home-articles-v1.js'), 'utf8');
  const listingScript = fs.readFileSync(path.join(root, 'js/articles.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css/inspection-cases-v1.css'), 'utf8');
  assert.match(script, /article\.type === 'inspection_case'/);
  assert.doesNotMatch(script, /createArticleCard|data-category="blog"|網誌|最新優惠|Latest offers/);
  assert.doesNotMatch(listingScript, /data-category|Latest offers|網誌|最新優惠/);
  assert.match(script, /groupedCases\(\)/);
  assert.match(script, /articles\.html\?estate=/);
  assert.match(css, /\.case-estate > summary/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /object-fit: contain/);
  assert.doesNotMatch(script, /mock|sample|example estate|模擬案例|虛構屋苑/i);
});

test('admin form separates case fields and warns public photo URLs are not private drafts', function () {
  const admin = fs.readFileSync(path.join(root, 'admin/index.html'), 'utf8');
  assert.match(admin, /value="inspection_case"/);
  assert.match(admin, /id="editEstateName"[^>]*maxlength="120"/);
  assert.match(admin, /id="editCaseDescription"[^>]*maxlength="2000"/);
  assert.match(admin, /即使案例仍是草稿，持有網址的人亦可能查看/);
  assert.match(admin, /移除 GPS／EXIF 等位置資料/);
  assert.match(admin, /公開檢驗個案前，請至少上傳一張相片/);
  assert.match(admin, /onclick="showPage\('estates'\); return false;">🏘️ 管理屋苑/);
  assert.match(admin, /id="newEstateName" maxlength="120"/);
  assert.match(admin, /function createEstateAlbum\(/);
  assert.match(admin, /function uploadEstatePhotos\(/);
  assert.match(admin, /將相片拖放到此處，或點擊選擇圖片/);
  assert.match(admin, /function bindFileDropZone\(/);
  assert.match(admin, /addEventListener\('drop'/);
  assert.match(admin, /is-drag-over/);
  assert.match(admin, /Array\.isArray\(input\) \? input : Array\.from\(input\.files \|\| \[\]\)/);
});

test('admin exposes only overview, estate creation and estate management, with album flow', function () {
  const admin = fs.readFileSync(path.join(root, 'admin/index.html'), 'utf8');
  const nav = admin.match(/<nav class="admin-nav">([\s\S]*?)<\/nav>/);
  assert.ok(nav, 'admin navigation exists');
  assert.equal((nav[1].match(/<a\b/g) || []).length, 3, 'navigation has exactly three entries');
  assert.deepEqual(Array.from(nav[1].matchAll(/data-page="([^"]+)"/g), match => match[1]), [
    'dashboard', 'estate-create', 'estates'
  ]);
  assert.match(nav[1], /總覽/);
  assert.match(nav[1], /新增屋苑/);
  assert.match(nav[1], /管理屋苑/);
  assert.match(admin, /<div id="page-estate-create" class="hidden">[\s\S]*?id="newEstateName"/);
  assert.match(admin, /id="newEstateStatus"[\s\S]*?<option value="draft" selected>草稿<\/option><option value="published">已公開<\/option>/);
  assert.match(admin, /var status = document\.getElementById\('newEstateStatus'\)\.value/);
  assert.match(admin, /JSON\.stringify\(\{ estateName: estateName, description: description, status: status \}\)/);
  assert.match(admin, /class="estate-intro dashboard-help"/);
  assert.match(admin, /\.dashboard-help \{ margin: 16px 0 22px; \}/);
  assert.match(admin, /function showPage\(page\)[\s\S]*?var visiblePages = \['dashboard', 'estate-create', 'estates'\]/);
  assert.match(admin, /function showPageDirect\(page\)[\s\S]*?var visiblePages = \['dashboard', 'estate-create', 'estates'\]/);
  assert.match(admin, /document\.getElementById\('statEstates'\)/);
  assert.match(admin, /document\.getElementById\('statPublishedEstates'\)/);
  assert.match(admin, /document\.getElementById\('statPhotos'\)/);
  assert.match(admin, /showPageDirect\('estates'\);[\s\S]*?await loadEstates\(\);[\s\S]*?openEstateAlbum\(result\.album\.id\)/);
  assert.match(admin, /function openEstateAlbum\(id\)[\s\S]*?showPageDirect\('estates'\)/);
  assert.match(admin, /onclick="editEstate\(/);
  assert.match(admin, /function editEstate\(id\)/);
  assert.match(admin, /id="estateName" maxlength="120"/);
  assert.match(admin, /id="estateStatus"/);
  assert.match(admin, /function saveEstateDetails\(\)/);
  assert.match(admin, /JSON\.stringify\(\{ estateName: estateName, description: description, status: status, updatedAt: estate\.updatedAt \|\| undefined \}\)/);
});
