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

test('inspection-case listings put estate albums first and preserve blog and offer filters in all languages', function () {
  for (const [file, caseLabel] of editions) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const cases = html.indexOf('data-category="cases"');
    const blog = html.indexOf('data-category="blog"');
    const offers = html.indexOf('最新優惠') >= 0 ? html.indexOf('最新優惠') : html.indexOf('Latest offers');
    assert.ok(cases >= 0 && blog > cases && offers > blog, file + ' keeps case, blog and offer tabs in that order');
    assert.match(html, /<div\b(?=[^>]*\bid="case-list")(?=[^>]*\bclass="case-estate-list")[^>]*>/);
    assert.match(html, new RegExp('<h1>.*' + caseLabel + '.*<\\/h1>'));
    assert.match(html, /inspection-cases-v1\.css\?v=20261214-estate-albums/);
  }
});

test('homepage case aggregator uses only published estate records and creates estate-level deep links', function () {
  const script = fs.readFileSync(path.join(root, 'js/home-articles-v1.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css/inspection-cases-v1.css'), 'utf8');
  assert.match(script, /article\.type === 'inspection_case'/);
  assert.match(script, /groupedCases\(\)/);
  assert.match(script, /articles\.html\?estate=/);
  assert.match(script, /articles\.filter\(function \(article\)/);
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
});
