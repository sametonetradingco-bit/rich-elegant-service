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
const homeCases = JSON.parse(fs.readFileSync(path.join(root, 'data/home-cases.json'), 'utf8'));
assert.ok(Array.isArray(homeCases), 'home cases data is a JSON array');
const hasApprovedCases = homeCases.some(entry => entry !== null && typeof entry === 'object' && entry.publishApproved === true);
// Literal titles from tools/home_cases.py's SECTION_TITLES contract.
const caseTitles = { 'zh-Hant': '客戶個案與評語', en: 'Client cases and testimonials', 'zh-Hans': '客户个案与评语' };
const attr = (raw, name) => raw.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find(value => value !== undefined);
const exampleTitles = { 'zh-Hant': '驗樓示例：現場發現與跟進', en: 'Home inspection examples: findings and follow-up', 'zh-Hans': '验房示例：现场发现与跟进' };

test('English homepage contains one local service H1 and seven mandatory section headings in the initial HTML', () => {
  const html = source('en', 'index');
  const copy = require('../locales/en-home-headings.json');
  const headings = level => Array.from(html.matchAll(new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)</h${level}>`, 'gi')),
    ([,text]) => text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(headings(1), [copy.h1.join(' ')]);
  assert.match(headings(1)[0], /residential property inspection in Hong Kong/i);
  const expected = Object.values(copy.h2);
  const coreHeadings = [
    'Home inspection checklist',
    'Flat handover, resale, renovation and window inspections',
    'Why choose our independent home inspectors?',
    'From booking to your inspection report',
    'Home inspection fees, timing and reports',
    'Book a home inspection on WhatsApp',
  ];
  const mandatoryHeadings = [...coreHeadings];
  mandatoryHeadings.splice(3, 0, exampleTitles.en);
  assert.deepEqual(expected, mandatoryHeadings, 'mapping inserts examples after why-us and preserves the six literal core headings');
  assert.equal(copy.h2[exampleTitles['zh-Hant']], exampleTitles.en, 'sample title has an explicit mapping');
  const allHeadings = headings(2);
  const withCases = [...expected];
  if (hasApprovedCases) withCases.splice(3, 0, caseTitles.en);
  assert.deepEqual(allHeadings, withCases, 'approved cases stay fourth, followed by mandatory examples before process');
  const originalHeadings = [...allHeadings];
  if (hasApprovedCases) originalHeadings.splice(3, 1);
  assert.deepEqual(originalHeadings, Object.values(copy.h2));
  assert.equal(new Set(originalHeadings).size, 7);
  originalHeadings.splice(3, 1);
  assert.deepEqual(originalHeadings, coreHeadings, 'all six original core H2s remain exact and ordered');
});

test('all three homepages show an accessible client-cases section only for explicitly approved JSON entries', () => {
  for (const code of Object.keys(editions)) {
    const html = source(code, 'index');
    const sections = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
      .filter(([, attrs]) => attr(attrs, 'id') === 'client-cases');
    const headings = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi)];
    const labels = headings.filter(([, attrs]) => attr(attrs, 'id') === 'client-cases-title');
    assert.equal(sections.length, hasApprovedCases ? 1 : 0, `${code}: section follows strict JSON boolean approval`);
    assert.equal(labels.length, hasApprovedCases ? 1 : 0, `${code}: no orphan case title`);
    assert.equal(headings.length, hasApprovedCases ? 8 : 7, `${code}: seven mandatory H2s plus only approved cases`);
    if (!hasApprovedCases) continue;
    assert.equal(attr(sections[0][1], 'aria-labelledby'), 'client-cases-title', `${code}: section is labelled`);
    const sectionHeadings = [...sections[0][2].matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi)];
    assert.equal(sectionHeadings.length, 1, `${code}: exactly one case-section H2`);
    assert.equal(attr(sectionHeadings[0][1], 'id'), 'client-cases-title');
    assert.equal(sectionHeadings[0][2].replace(/<[^>]*>/g, '').trim(), caseTitles[code]);
    assert.equal(attr(headings[3][1], 'id'), 'client-cases-title', `${code}: extra H2 is fourth`);
    assert.equal(headings[3][0], sectionHeadings[0][0], `${code}: fourth H2 belongs to the cases section`);
  }
});

test('all three homepages render three clearly labelled inspection examples in raw HTML, separate from client evidence', () => {
  for (const code of Object.keys(editions)) {
    const html = source(code, 'index');
    const sections = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)];
    const samples = sections.filter(([, attrs]) => attr(attrs, 'id') === 'inspection-examples');
    assert.equal(samples.length, 1, `${code}: examples are always present`);
    const [raw, attrs, inner] = samples[0];
    assert.equal(attr(attrs, 'aria-labelledby'), 'inspection-examples-title');
    const titles = [...inner.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi)];
    assert.equal(titles.length, 1, `${code}: one sample H2`);
    assert.equal(attr(titles[0][1], 'id'), 'inspection-examples-title');
    assert.equal(titles[0][2].replace(/<[^>]*>/g, '').trim(), exampleTitles[code]);
    assert.equal([...html.matchAll(/<h2\b([^>]*)>/gi)].filter(([, attrs]) => attr(attrs, 'id') === 'inspection-examples-title').length, 1, `${code}: no duplicate sample label`);
    const headings = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi)];
    const sampleIndex = hasApprovedCases ? 4 : 3;
    assert.equal(attr(headings[sampleIndex][1], 'id'), 'inspection-examples-title', `${code}: examples follow why-us and optional cases`);
    const sectionIndex = sections.indexOf(samples[0]);
    if (hasApprovedCases) assert.equal(attr(sections[sectionIndex - 1][1], 'id'), 'client-cases', `${code}: cases immediately precede samples`);
    assert.ok(sections[sectionIndex + 1][2].includes(headings[sampleIndex + 1][0]), `${code}: process immediately follows samples`);
    const disclaimer = inner.slice(0, inner.indexOf('<article')).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    assert.match(disclaimer, code === 'en' ? /(?:fictional|simulated).*not.*client cases or reviews/i : /(?:模擬|模拟).*並非|(?:模擬|模拟).*并非/, `${code}: simulated-only mode explicitly disclaims real client evidence`);
    const articles = [...inner.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article\s*>/gi)];
    assert.equal(articles.length, 3, `${code}: three sample articles in initial markup`);
    for (const [, , article] of articles) {
      const labelTags = [...article.matchAll(/<([a-z][a-z0-9:-]*)\b([^>]*)>/gi)]
        .filter(([, , attrs]) => (attr(attrs, 'class') || '').split(/\s+/).includes('example-label'));
      assert.equal(labelTags.length, 1, `${code}: each article has its own example-label`);
      const label = article.slice(labelTags[0].index).match(new RegExp(`^<${labelTags[0][1]}\\b[^>]*>([\\s\\S]*?)<\\/${labelTags[0][1]}\\s*>`, 'i'));
      assert.ok(label, `${code}: label has literal text`);
      assert.match(label[1].replace(/<[^>]*>/g, '').trim(), code === 'en' ? /simulat/i : /模擬|模拟/, `${code}: simulated-only label, not customer evidence`);
      const h3 = [...article.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi)];
      assert.equal(h3.length, 1, `${code}: each article has one H3`);
      assert.ok(h3[0][1].replace(/<[^>]*>/g, '').trim(), `${code}: nonblank sample title`);
    }
    assert.doesNotMatch(raw, /<(?:blockquote|q|cite|script)\b|application\/ld\+json|schema\.org\/(?:Review|AggregateRating)|\b(?:reviewRating|aggregateRating|ratingValue|reviewBody)\b|[★☆⭐]|(?:class|itemprop)\s*=\s*["'][^"']*(?:quote|review|rating|star|attribution|author)/i, `${code}: samples contain no quotation, review schema, stars or attribution`);
    assert.doesNotMatch(raw, /\bhidden(?:\s|=|>)|aria-hidden\s*=\s*["']true["']|\bclass\s*=\s*["'][^"']*\bfade-in\b|\bstyle\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b)/i, `${code}: examples do not require JavaScript to become visible`);
  }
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
