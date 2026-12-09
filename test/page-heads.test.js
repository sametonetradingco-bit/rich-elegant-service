const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { CANONICAL_ORIGIN, MARKETING_PATHS } = require('../lib/seo');

function one(html, expr) {
  const matches = [...html.matchAll(expr)];
  assert.equal(matches.length, 1, String(expr));
  return matches[0][1];
}

test('all marketing pages identify their own canonical URL and share meaningful distinct metadata', function () {
  const titles = new Set();
  const descriptions = new Set();
  for (const url of MARKETING_PATHS) {
    const filename = url === '/' ? 'index.html' : url.slice(1);
    const html = fs.readFileSync(path.join(__dirname, '..', filename), 'utf8');
    const head = one(html, /<head>([\s\S]*?)<\/head>/g);
    const canonical = one(head, /<link rel="canonical" href="([^"]+)"\s*\/?>/g);
    const title = one(head, /<title>([^<]+)<\/title>/g);
    const description = one(head, /<meta name="description" content="([^"]+)"\s*\/?>/g);
    assert.equal(canonical, CANONICAL_ORIGIN + url);
    assert.equal(one(head, /<meta property="og:url" content="([^"]+)"\s*\/?>/g), canonical);
    assert.equal(one(head, /<meta property="og:title" content="([^"]+)"\s*\/?>/g), title);
    assert.equal(one(head, /<meta property="og:description" content="([^"]+)"\s*\/?>/g), description);
    assert.doesNotMatch(head, /noindex/i);
    assert.match(title, /雅博工程公司/);
    titles.add(title);
    descriptions.add(description);
    if (url === '/') {
      const graph = JSON.parse(one(head, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))['@graph'];
      const company = graph.find(node => node['@type'] === 'Organization');
      const site = graph.find(node => node['@type'] === 'WebSite');
      assert.equal(site.url, canonical);
      assert.equal(site.publisher['@id'], company['@id']);
      assert.equal(company.name, '雅博工程公司');
      assert.match(html, /href="tel:\+85264127082"/);
      assert.equal(company.telephone, '+85264127082');
    }
  }
  assert.equal(titles.size, MARKETING_PATHS.length);
  assert.equal(descriptions.size, MARKETING_PATHS.length);
});
