'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { renderArticlesPage, escapeHtml, publicArticles } = require('../lib/seo');

const template = '<html lang="zh-Hant"><head></head><body><h1>Blog</h1><div id="article-list"></div><div id="article-detail"></div></body></html>';
function article(content) {
  return { id: 'format-test', title: 'Title **literal**', content, category: 'Blog', date: '2026-12-09', images: [] };
}
function copy(content) {
  const html = renderArticlesPage(template, [], { article: article(content) });
  return html.match(/<div class="article-copy">([\s\S]*?)<\/div>/)[1];
}
function legacy(content) {
  return content.split(/\r?\n\s*\r?\n/).map(paragraph => '<p>' + escapeHtml(paragraph).replace(/\r?\n/g, '<br>') + '</p>').join('');
}

test('isolated H2 opts into headings, paragraphs, bold and contiguous lists', () => {
  const content = '介紹\n\n## 檢查 **空鼓**\n\n第一行\n第二行\n### 記錄\n- **位置**\n- 數量\n1. 拍照\n2. 聯絡\n\n結語';
  assert.equal(copy(content), '<p>介紹</p><h2>檢查 <strong>空鼓</strong></h2><p>第一行<br>第二行</p><h3>記錄</h3><ul><li><strong>位置</strong></li><li>數量</li></ul><ol><li>拍照</li><li>聯絡</li></ol><p>結語</p>');
});

test('legacy copy retains exact paragraph breaks, Markdown literals and escaping', () => {
  for (const content of [
    '第一段 <img src=x onerror=alert(1)>\n\n第二段 & "quotes" \'apostrophe\'',
    '**bold**\n- bullet\n1. numbered\n[pricing](/pricing.html)',
    '### H3 only\n\nText',
    'Intro\n## not separated\n\nText',
    'Intro\n\n## not isolated\nText',
    '##Heading without space\n\nText',
    '\n\nFirst\r\nline\r\n \r\nLast\n\n'
  ]) assert.equal(copy(content), legacy(content));
});

test('H2 at document boundaries and CRLF whitespace blank lines opt in', () => {
  assert.equal(copy('## Heading'), '<h2>Heading</h2>');
  assert.equal(copy('## Heading\r\n \t\r\nParagraph'), '<h2>Heading</h2><p>Paragraph</p>');
  assert.equal(copy('Intro\n\n## End'), '<p>Intro</p><h2>End</h2>');
});

test('only exact approved public routes and source URLs become anchors', () => {
  const urls = [
    '/services.html#new', '/pricing.html', '/process.html',
    'https://tcnatile.com/resource-center/faq/hollow-loose-tile/',
    'https://www.consumer.org.hk/tc/press-release/p-548-first-hand-properties',
    'https://www.srpa.gov.hk/tc/publicity-materials/purchasing-firsthand-properties/10.html'
  ];
  for (const url of urls) {
    assert.equal(copy('## Links\n\n[**來源** & <source>](' + url + ')'), '<h2>Links</h2><p><a href="' + url + '"><strong>來源</strong> &amp; &lt;source&gt;</a></p>');
  }
  assert.equal(copy('## Links\n\n**[價目](/pricing.html)**'), '<h2>Links</h2><p><strong><a href="/pricing.html">價目</a></strong></p>');
});

test('disallowed and near-match links remain escaped literal source', () => {
  const urls = [
    '/admin', '/api/articles', '/data/articles.json', '/services.html',
    '/pricing.html?x=1', '/pricing.html#new', '/PRICING.html', '//evil.test',
    'https://evil.test/x', 'javascript:alert', 'data:text/html,evil',
    'https://tcnatile.com/resource-center/faq/hollow-loose-tile',
    'http://tcnatile.com/resource-center/faq/hollow-loose-tile/',
    'https://www.consumer.org.hk/tc/press-release/p-548-first-hand-properties/',
    'https://www.srpa.gov.hk/tc/publicity-materials/purchasing-firsthand-properties/10.html?x=1',
    '/pricing.html"onclick="evil', '/pricing.html%00', '/pricing.html/../admin'
  ];
  for (const url of urls) {
    const source = '[<label> & "quoted"](' + url + ')';
    assert.equal(copy('## Links\n\n' + source), '<h2>Links</h2><p>' + escapeHtml(source) + '</p>', url);
  }
});

test('raw markup, malformed Markdown and unsupported blocks never become trusted HTML', () => {
  const source = '<script>alert("x")</script> & \'x\'\n**<img src=x onerror=alert(1)>**\n<a href="/pricing.html">raw</a>\n[bad](javascript:alert(1))\n[open](/pricing.html\n**unclosed\n# H1\n#### H4\n> quote\n```';
  const result = copy('## <svg onload=evil>\n\n' + source);
  assert.ok(result.startsWith('<h2>&lt;svg onload=evil&gt;</h2>'));
  assert.ok(result.includes('<strong>&lt;img src=x onerror=alert(1)&gt;</strong>'));
  assert.ok(result.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;x&#39;'));
  assert.ok(result.includes('[bad](javascript:alert(1))'));
  assert.ok(result.includes('# H1<br>#### H4<br>&gt; quote<br>```'));
  assert.doesNotMatch(result, /<script|<img|<svg|<a\b|<h1|<h4|<blockquote|<pre/);
});

test('separate list runs are not merged and unsupported markers stay paragraphs', () => {
  assert.equal(copy('## Lists\n\n- A\n- B\n\n- C\n1. D\n2. E\n\n* literal\n1) literal'), '<h2>Lists</h2><ul><li>A</li><li>B</li></ul><ul><li>C</li></ul><ol><li>D</li><li>E</li></ol><p>* literal<br>1) literal</p>');
});

test('formatting is detail-copy only and public projection preserves source', () => {
  const content = '## Heading\n\n**Body** [價目](/pricing.html)';
  const record = { ...article(content), status: 'published', excerpt: '**literal excerpt**' };
  assert.equal(publicArticles([record])[0].content, content);
  const detail = renderArticlesPage(template, [record], { article: record });
  assert.ok(detail.includes('<h1>Title **literal**</h1>'));
  assert.ok(detail.includes('<meta name="description" content="**literal excerpt**">'));
  const listing = renderArticlesPage(template, [record]);
  assert.ok(listing.includes('<h3 lang="">Title **literal**</h3><p lang="">**literal excerpt**</p>'));
  assert.doesNotMatch(listing, /<strong>|<h2>/);
});
