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
// Site-owned composition headings, separate from the strict record renderer.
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
    '驗樓服務收費', '驗樓流程：由預約到收報告', '檢驗個案', '常見問題', '雅博工程公司',
    '尋求合作', '預約上門驗樓'];
  assert.equal(Object.keys(copy.h2).length, 10, 'only current primary heading keys remain');
  const expected = headingKeys.map(key => copy.h2[key]);
  const contracts = [
    /(?:flat handover|new[- ]build|new (?:flat|home)).*resale.*renovation.*inspection/i,
    'Home inspection checklist',
    'Why choose our independent home inspectors?',
    'Home inspection fees',
    'From booking to your inspection report',
    'Inspection cases',
    'Frequently asked questions',
    'About Rich Elegant Service Co.',
    'Partner with Rich Elegant',
    'Book an on-site home inspection',
  ];
  assert.equal(expected.length, 10);
  contracts.forEach((value, index) => value instanceof RegExp
    ? assert.match(expected[index], value) : assert.equal(expected[index], value));
  assert.doesNotMatch(attr(heroImage[1], 'alt'), /window/i);
  const allHeadings = headings(2);
  assert.deepEqual(allHeadings, expected, 'the homepage contains only the ten primary section H2s');
  assert.equal(new Set(allHeadings).size, 10);
});

test('all three homepages omit the retired client-case section and its stylesheet', () => {
  for (const code of Object.keys(editions)) {
    const html = source(code, 'index');
    assert.doesNotMatch(html, /HOME-CASES|id="client-cases"|client-cases-title|home-experience-share|home-cases-v1\.css/,
      `${code}: no retired sharing markup or stylesheet`);
    assert.ok(html.indexOf('id="home-about"') < html.indexOf('id="home-partnerships"'),
      `${code}: About is followed by Partnerships without an intervening case section`);
  }
});

test('English homepage links each service card and the pricing section to the right English destination', () => {
  const html = source('en','index');
  const main = html.match(/<main\b[^>]*>([\s\S]+?)<\/main>/)[1];
  const cards = main.match(/<div class="card-grid">([\s\S]+?)<\/section>/)[1];
  const services = source('en','services');
  for (const [id,label] of Object.entries({new:'New flat handover inspection',secondhand:'Resale property inspection',renovation:'Renovation completion inspection'})) {
    assert.ok(cards.includes(`href="/en/${({new:'new-flat-inspection',secondhand:'resale-property-inspection',renovation:'renovation-inspection'})[id]}.html">${label}</a>`));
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
    assert.equal(heroLinks.length, 1, 'only the banner image link remains');
    assert.ok(heroLinks.every(([, raw]) => !hasClass(raw, 'btn')), 'neither hero CTA button remains');
    for (const [name, expected] of [
      ['fb-banner-link', '/assets/fieldbook/home-inspection-only-2048.webp'],
    ]) {
      const matches = heroLinks.filter(([, raw]) => hasClass(raw, name));
      assert.equal(matches.length, 1, `${code}: preserved ${name}`);
      assert.equal(resolve(attr(matches[0][1], 'href')).pathname, expected);
    }
    const facts = [...hero.matchAll(/<div\b([^>]*)>(?=\s*<strong\b)([\s\S]*?)<\/div\s*>/gi)]
      .filter(([, raw]) => hasClass(raw, 'fb-fact')).map(([, , inner]) => inner);
    assert.equal(facts.length, 0, `${code}: fee, payment and report fact strip is removed`);
    assert.doesNotMatch(hero, /class="fb-facts|class="fb-fact|class="fb-fee-link"/);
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

test('all home and process flows use the revised report wording and omit inspection-day preparation', () => {
  const reportCopy = {
    'zh-Hant': '驗樓完成後 2 個工作天內交付詳細圖文報告，列出問題及位置標示。驗樓完成並收到報告後才支付全費。',
    en: 'Within 2 working days after the home inspection is completed, we will deliver a detailed report with photos that lists the issues and marks their locations. Full payment is due only after the inspection is complete and you have received the report.',
    'zh-Hans': '验房完成后 2 个工作日内交付详细图文报告，列出问题及位置标注。验房完成并收到报告后才支付全部费用。',
  };
  const preparationCopy = /驗樓當日準備|準備鑰匙及門禁|確認已接通水電|提供平面圖|Preparing for inspection day|Prepare the keys and access cards|Confirm that water and electricity are connected|Provide a floor plan|验房当日准备|准备钥匙及门禁|确认已接通水电|提供平面图/;
  for (const code of Object.keys(editions)) {
    for (const page of ['index', 'process']) {
      const html = source(code, page);
      assert.ok(html.includes(reportCopy[code]), `${code}/${page} uses the revised report wording`);
      assert.doesNotMatch(html, /列出問題及改善建議|listing the issues and recommendations for improvement|列出问题及改善建议/);
    }
    assert.doesNotMatch(source(code, 'process'), preparationCopy, `${code} removes the full inspection-day preparation section`);
  }
});

test('localized pricing pages show limited-time and regular rates and minimum fees', () => {
  for (const code of ['en','zh-Hans']) {
    const html = source(code,'pricing');
    for (const expected of ['HK$3.5','HK$4.0','HK$3.8','HK$4.5','HK$1,500','HK$1,800','1,750']) {
      assert.ok(html.includes(expected), `${code} missing ${expected}`);
    }
    assert.equal((html.match(/pricing-badge--limited/g) || []).length, 2, `${code} marks both services as limited-time offers`);
    assert.equal((html.match(/pricing-original/g) || []).length, 2, `${code} lists both regular-price rows`);
    assert.match(html, code==='en' ? /Limited-time offer/i : /限时优惠/);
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
