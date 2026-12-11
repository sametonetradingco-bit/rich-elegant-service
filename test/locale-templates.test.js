const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CANONICAL_ORIGIN } = require('../lib/seo');
const root = path.join(__dirname, '..');
const editions = { 'zh-Hant':'', en:'/en', 'zh-Hans':'/zh-hans' };
const pages = ['index','services','pricing','process','faq','about','partnerships','articles'];
const source = (code,name) => fs.readFileSync(path.join(root, editions[code].slice(1), name+'.html'), 'utf8');
const route = (code,name) => editions[code] + (name === 'index' ? '/' : '/'+name+'.html');
const homeCases = JSON.parse(fs.readFileSync(path.join(root, 'data/home-cases.json'), 'utf8'));
assert.ok(Array.isArray(homeCases), 'home cases data is a JSON array');
const hasApprovedCases = homeCases.some(entry => entry !== null && typeof entry === 'object' && entry.publishApproved === true);
// Site-owned composition headings, separate from the strict record renderer.
const caseTitles = { 'zh-Hant': '客戶驗樓分享', en: 'Client inspection experiences', 'zh-Hans': '客户验房分享' };
const attr = (raw, name) => raw.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find(value => value !== undefined);

test('English homepage contains one local service H1 and all ten primary section headings in the initial HTML', () => {
  const html = source('en', 'index');
  const copy = require('../locales/en-home-headings.json');
  const headings = level => Array.from(html.matchAll(new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)</h${level}>`, 'gi')),
    ([,text]) => text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(headings(1), [''], 'no extra printed title beside the artwork');
  const heroImage = html.match(/<h1\b[^>]*>[\s\S]*?<img\b([^>]+)>[\s\S]*?<\/h1>/i);
  assert.ok(heroImage);
  assert.match(attr(heroImage[1], 'alt'), /(?:home|property|residential).*inspection/i);
  const headingKeys = ['新樓、二手樓及裝修驗收', '住宅驗樓檢查清單', '點解揀雅博獨立驗樓師？',
    '驗樓服務收費', '驗樓流程：由預約到收報告', '網誌／最新優惠', '常見問題', '雅博工程公司',
    '尋求合作', '用 WhatsApp 預約上門驗樓'];
  assert.equal(Object.keys(copy.h2).length, 10, 'only current primary heading keys remain');
  const expected = headingKeys.map(key => copy.h2[key]);
  const contracts = [
    /(?:flat handover|new[- ]build|new (?:flat|home)).*resale.*renovation.*inspection/i,
    'Home inspection checklist',
    'Why choose our independent home inspectors?',
    'Home inspection fees',
    'From booking to your inspection report',
    'Blog / latest offers',
    'Frequently asked questions',
    'About Rich Elegant Service Co.',
    'Partner with Rich Elegant',
    'Book a home inspection on WhatsApp',
  ];
  assert.equal(expected.length, 10);
  contracts.forEach((value, index) => value instanceof RegExp
    ? assert.match(expected[index], value) : assert.equal(expected[index], value));
  assert.doesNotMatch(attr(heroImage[1], 'alt'), /window/i);
  const allHeadings = headings(2);
  const withCases = [...expected];
  withCases.splice(8, 0, caseTitles.en);
  assert.deepEqual(allHeadings, withCases, 'experience invitation H2 follows the about section');
  const originalHeadings = [...allHeadings];
  originalHeadings.splice(8, 1);
  assert.deepEqual(originalHeadings, expected);
  assert.equal(new Set(originalHeadings).size, 10);
});

test('all three homepages show one accessible invitation, with cards only for explicitly approved JSON entries', () => {
  for (const code of Object.keys(editions)) {
    const html = source(code, 'index');
    const sections = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
      .filter(([, attrs]) => attr(attrs, 'id') === 'client-cases');
    const headings = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi)];
    const labels = headings.filter(([, attrs]) => attr(attrs, 'id') === 'client-cases-title');
    assert.equal(sections.length, 1, `${code}: one useful experience invitation`);
    assert.equal(labels.length, 1, `${code}: no orphan or duplicate case title`);
    assert.equal(headings.length, 11, `${code}: ten primary H2s plus the case invitation`);
    assert.equal(attr(sections[0][1], 'aria-labelledby'), 'client-cases-title', `${code}: section is labelled`);
    const sectionHeadings = [...sections[0][2].matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2\s*>/gi)];
    assert.equal(sectionHeadings.length, 1, `${code}: exactly one case-section H2`);
    assert.equal(attr(sectionHeadings[0][1], 'id'), 'client-cases-title');
    assert.equal(sectionHeadings[0][2].replace(/<[^>]*>/g, '').trim(), caseTitles[code]);
    assert.equal(attr(headings[8][1], 'id'), 'client-cases-title', `${code}: case invitation follows the about section`);
    assert.equal(headings[8][0], sectionHeadings[0][0], `${code}: case H2 belongs to the labelled section`);
    const cards = [...sections[0][2].matchAll(/<article\b/g)];
    assert.equal(cards.length, homeCases.filter(entry => entry?.publishApproved === true).length,
      `${code}: only approved records have cards`);
    if (!hasApprovedCases) assert.doesNotMatch(sections[0][2], /home-cases-grid|home-case--|<blockquote\b|<article\b/,
      `${code}: no empty record grid or placeholder`);
    assert.equal((sections[0][2].match(/class="home-experience-share"/g) || []).length, 1,
      `${code}: invitation action is not an extra booking CTA`);
  }
});

test('English homepage links each service card and the pricing section to the right English destination', () => {
  const html = source('en','index');
  const main = html.match(/<main\b[^>]*>([\s\S]+?)<\/main>/)[1];
  const cards = main.match(/<div class="card-grid">([\s\S]+?)<\/section>/)[1];
  const services = source('en','services');
  for (const [id,label] of Object.entries({new:'New flat handover inspection',secondhand:'Resale home inspection',renovation:'Renovation inspection'})) {
    assert.ok(cards.includes(`href="/en/services.html#${id}">${label}</a>`));
    assert.ok(services.includes(`id="${id}"`));
  }
  const pricing = main.match(/<section\b[^>]*id="home-pricing"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.ok(pricing.includes('href="/en/pricing.html">View full pricing details</a>'));
  const hero = main.match(/<section\b[^>]*class="[^"]*\bfb-hero\b[^"]*"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.doesNotMatch(hero, /hero-actions|Explore our (?:home|property|residential) inspection services/);
  assert.doesNotMatch(hero, /https:\/\/wa\.me\/85291843154|Book a home inspection now/);
  assert.match(html, /<header\b[\s\S]*?<a aria-label="Rich Elegant Service Co\. homepage" class="logo"[^>]*>[\s\S]*?<img alt=""[^>]*src="\/assets\/logo-icon.jpeg"/);
  assert.match(html, /<footer\b[\s\S]*?<img alt="Rich Elegant Service Co\."/);
});

for (const code of Object.keys(editions)) {
  test(`${code} homepage removes only the hero action row and preserves facts, image, fees and other contact links`, () => {
    const html = source(code, 'index');
    const hasClass = (raw, name) => (attr(raw, 'class') || '').split(/\s+/).includes(name);
    const links = markup => [...markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)];
    const section = name => {
      const matches = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
        .filter(([, raw]) => hasClass(raw, name));
      assert.equal(matches.length, 1, `${code}: one ${name} section`);
      return matches[0][2];
    };
    const resolve = href => new URL(href, `https://homepage.test${route(code, 'index')}`);
    const hero = section('fb-hero');
    assert.ok([...hero.matchAll(/<[a-z][a-z0-9:-]*\b([^>]*)>/gi)]
      .every(([, raw]) => !hasClass(raw, 'hero-actions')), 'no empty or hidden hero action row');
    const heroLinks = links(hero);
    assert.equal(heroLinks.length, 2, 'only the banner image and fee-detail links remain');
    assert.ok(heroLinks.every(([, raw]) => !hasClass(raw, 'btn')), 'neither hero CTA button remains');
    for (const [name, expected] of [
      ['fb-banner-link', '/assets/fieldbook/home-inspection-only-2048.webp'],
      ['fb-fee-link', route(code, 'pricing')],
    ]) {
      const matches = heroLinks.filter(([, raw]) => hasClass(raw, name));
      assert.equal(matches.length, 1, `${code}: preserved ${name}`);
      assert.equal(resolve(attr(matches[0][1], 'href')).pathname, expected);
    }
    const facts = [...hero.matchAll(/<div\b([^>]*)>(?=\s*<strong\b)([\s\S]*?)<\/div\s*>/gi)]
      .filter(([, raw]) => hasClass(raw, 'fb-fact')).map(([, , inner]) => inner);
    const expectedFacts = {
      'zh-Hant': [['HK$1,500', '住宅驗樓最低收費'], ['免訂金', '收到報告後才付款'], ['2 個工作天內', '驗樓後交付 PDF 圖文報告']],
      en: [['HK$1,500', 'Minimum home inspection fee'], ['No deposit', 'Pay when you receive your report'], ['Within 2 working days', 'PDF photo report after inspection']],
      'zh-Hans': [['HK$1,500', '住宅验房最低收费'], ['免订金', '收到报告后再付款'], ['2 个工作日内', '验房后交付 PDF 图文报告']],
    };
    assert.deepEqual(facts.map(fact => [fact.match(/<strong\b[^>]*>([^<]*)<\/strong>/)[1],
      fact.match(/<span\b[^>]*>([^<]*)<\/span>/)[1]]), expectedFacts[code], 'localized fee/payment facts remain; report deadline is within two working days');
    const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)[1];
    const nav = [...header.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav>/gi)]
      .find(([, raw]) => hasClass(raw, 'main-nav'));
    assert.ok(nav, 'header main navigation remains');
    assert.deepEqual(links(nav[2]).map(([, raw]) => {
      const url = resolve(attr(raw, 'href'));
      return url.pathname + url.hash;
    }), [route(code, 'index'), route(code, 'services'), `${route(code, 'index')}#why-choose-us`,
      ...['pricing', 'process', 'articles', 'faq', 'about'].map(page => route(code, page)),
      route(code, 'partnerships'),
      `${route(code, 'about')}#contact`],
    'header navigation includes localized partnerships page before the unchanged about-page contact action');
    const whatsapp = 'https://wa.me/85291843154';
    for (const [markup, name] of [[section('cta-section'), 'btn-whatsapp'], [html, 'whatsapp-float']]) {
      const matches = links(markup).filter(([, raw]) => hasClass(raw, name));
      assert.equal(matches.length, 1, `${name} is retained outside the hero`);
      assert.equal(attr(matches[0][1], 'href'), whatsapp);
    }
    const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)[1];
    assert.equal(links(footer).filter(([, raw]) => attr(raw, 'href') === whatsapp).length, 1,
      'footer WhatsApp contact is retained');
  });
}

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
    assert.ok(html.includes('https://wa.me/85291843154'));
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
