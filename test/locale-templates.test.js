const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CANONICAL_ORIGIN } = require('../lib/seo');
const root = path.join(__dirname, '..');
const editions = { 'zh-Hant':'', en:'/en', 'zh-Hans':'/zh-hans' };
const pages = ['index','services','pricing','process','faq','about','articles'];
const source = (code,name) => fs.readFileSync(path.join(root, editions[code].slice(1), name+'.html'), 'utf8');
const route = (code,name) => editions[code] + (name === 'index' ? '/' : '/'+name+'.html');

test('English homepage contains one local service H1 and its six section headings in the initial HTML', () => {
  const html = source('en', 'index');
  const copy = require('../locales/en-home-headings.json');
  const headings = level => Array.from(html.matchAll(new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)</h${level}>`, 'gi')),
    ([,text]) => text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(headings(1), [copy.h1.join(' ')]);
  assert.match(headings(1)[0], /residential property inspection in Hong Kong/i);
  assert.deepEqual(headings(2), Object.values(copy.h2));
  assert.equal(new Set(headings(2)).size, 6);
});

test('English homepage links each service card and the fee answer to the right English destination', () => {
  const html = source('en','index');
  const main = html.match(/<main\b[^>]*>([\s\S]+?)<\/main>/)[1];
  const cards = main.match(/<div class="card-grid">([\s\S]+?)<\/section>/)[1];
  const services = source('en','services');
  for (const [id,label] of Object.entries({new:'New flat handover inspection',secondhand:'Resale home inspection',renovation:'Renovation inspection',window:'Window inspection service'})) {
    assert.ok(cards.includes(`href="/en/services.html#${id}">${label}</a>`));
    assert.ok(services.includes(`id="${id}"`));
  }
  const feeAnswer = main.match(/<summary>How are home inspection fees calculated\?<\/summary>([\s\S]*?)<\/details>/)[1];
  assert.ok(feeAnswer.includes('href="/en/pricing.html">See home inspection fees and examples</a>'));
  assert.ok(main.includes('href="/en/services.html">Explore our property inspection services</a>'));
  assert.ok(main.includes('href="https://wa.me/85264127082">Book a home inspection now</a>'));
  assert.match(html, /<header\b[\s\S]*?<a aria-label="Rich Elegant Service Co\. homepage" class="logo"[^>]*>[\s\S]*?<img alt=""[^>]*src="\/assets\/logo-icon.jpeg"/);
  assert.match(html, /<footer\b[\s\S]*?<img alt="Rich Elegant Service Co\."/);
});

test('all public templates have reciprocal, page-specific language choices; the default stays Traditional Chinese', () => {
  for (const code of Object.keys(editions)) for (const name of pages) {
    const html = source(code,name);
    const expected = new Map(Object.keys(editions).map(other => [other, CANONICAL_ORIGIN+route(other,name)]));
    expected.set('x-default', CANONICAL_ORIGIN+route('zh-Hant',name));
    const links = [...html.matchAll(/<link\b[^>]*hreflang="([^"]+)"[^>]*>/g)];
    assert.equal(links.length,4);
    for (const [tag, lang] of links) { assert.ok(expected.has(lang)); assert.ok(tag.includes('href="'+expected.get(lang)+'"')); expected.delete(lang); }
    assert.equal(expected.size,0);
    const nav = html.match(/<nav class="language-switch"[^>]*>([\s\S]*?)<\/nav>/)[1];
    assert.equal((nav.match(/<a\s/g)||[]).length,3);
    assert.ok(nav.includes('href="'+route(code,name)+'" aria-current="true"'));
    assert.ok(html.includes('https://wa.me/85264127082'));
    assert.match(html, /<html lang="(?:en|zh-Hans|zh-Hant-HK)"/);
    if (code!=='zh-Hant') assert.doesNotMatch(html, /as="font"/);
  }
});

test('localized fees retain currency, minimum and floor-area basis', () => {
  for (const code of ['en','zh-Hans']) {
    const html = source(code,'pricing');
    for (const expected of ['HK$3.5','HK$4','HK$1,500','HK$1,750']) assert.ok(html.includes(expected),code+' '+expected);
    assert.match(html, code==='en' ? /saleable/i : /实用面积/);
    assert.match(html, code==='en' ? /no deposit/i : /无需订金/);
  }
});
