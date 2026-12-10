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

test('English homepage contains one local service H1 and its six section headings in the initial HTML', () => {
  const html = source('en', 'index');
  const copy = require('../locales/en-home-headings.json');
  const headings = level => Array.from(html.matchAll(new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)</h${level}>`, 'gi')),
    ([,text]) => text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(headings(1), [''], 'no extra printed title beside the artwork');
  const heroImage = html.match(/<h1\b[^>]*>[\s\S]*?<img\b([^>]+)>[\s\S]*?<\/h1>/i);
  assert.ok(heroImage);
  assert.match(attr(heroImage[1], 'alt'), /(?:home|property|residential).*inspection/i);
  const headingKeys = ['住宅驗樓檢查清單', '新樓、二手樓及裝修驗收', '點解揀雅博獨立驗樓師？',
    '驗樓流程：由預約到收報告', '驗樓收費、需時及報告：常見問題', '用 WhatsApp 預約上門驗樓'];
  assert.equal(Object.keys(copy.h2).length, 6, 'no retired heading key remains');
  const expected = headingKeys.map(key => copy.h2[key]);
  const contracts = [
    'Home inspection checklist',
    /(?:flat handover|new[- ]build|new (?:flat|home)).*resale.*renovation.*inspection/i,
    'Why choose our independent home inspectors?',
    'From booking to your inspection report',
    'Home inspection fees, timing and reports',
    'Book a home inspection on WhatsApp',
  ];
  assert.equal(expected.length, 6);
  contracts.forEach((value, index) => value instanceof RegExp
    ? assert.match(expected[index], value) : assert.equal(expected[index], value));
  assert.doesNotMatch(attr(heroImage[1], 'alt'), /window/i);
  const allHeadings = headings(2);
  const withCases = [...expected];
  if (hasApprovedCases) withCases.splice(3, 0, caseTitles.en);
  assert.deepEqual(allHeadings, withCases, 'only the approved cases H2 may be added, in fourth position');
  const originalHeadings = [...allHeadings];
  if (hasApprovedCases) originalHeadings.splice(3, 1);
  assert.deepEqual(originalHeadings, expected);
  assert.equal(new Set(originalHeadings).size, 6);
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
    assert.equal(headings.length, hasApprovedCases ? 7 : 6, `${code}: no other H2 additions`);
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

test('English homepage links each service card and the fee answer to the right English destination', () => {
  const html = source('en','index');
  const main = html.match(/<main\b[^>]*>([\s\S]+?)<\/main>/)[1];
  const cards = main.match(/<div class="card-grid">([\s\S]+?)<\/section>/)[1];
  const services = source('en','services');
  for (const [id,label] of Object.entries({new:'New flat handover inspection',secondhand:'Resale home inspection',renovation:'Renovation inspection'})) {
    assert.ok(cards.includes(`href="/en/services.html#${id}">${label}</a>`));
    assert.ok(services.includes(`id="${id}"`));
  }
  const feeAnswer = main.match(/<summary>How are home inspection fees calculated\?<\/summary>([\s\S]*?)<\/details>/)[1];
  assert.ok(feeAnswer.includes('href="/en/pricing.html">See home inspection fees and examples</a>'));
  assert.match(main, /href="\/en\/services\.html">Explore our (?:home|property|residential) inspection services<\/a>/);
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

test('all three homepages omit the withdrawn fictional examples, their stylesheet and former titles', () => {
  const formerTitles = {
    'zh-Hant': ['花灑關咗，水仲積喺浴屏邊', '窗台有水印，驗樓當日卻係乾嘅', '廚櫃抽屜拉到一半，先撞到旁邊把手'],
    en: ['Water pools by the shower screen', 'A dry windowsill with a water stain', 'A kitchen drawer catches on the next handle'],
    'zh-Hans': ['关了花洒，淋浴屏边仍有积水', '窗台有水印，验房当天却是干的', '厨房抽屉拉到一半，才碰到旁边的把手'],
  };
  for (const code of Object.keys(editions)) {
    const html = source(code, 'index');
    assert.doesNotMatch(html, /inspection-examples/i, `${code}: no withdrawn section, label or stylesheet reference`);
    for (const title of formerTitles[code]) {
      assert.ok(!html.includes(title), `${code}: former example H3 is absent: ${title}`);
    }
  }
});
