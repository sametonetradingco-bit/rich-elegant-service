const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const root = new URL('../', `file://${__filename}`);
const origin = 'https://homepage.test';
const whatsapp = 'https://wa.me/85291843154';
const brand = '雅博工程公司';
const homeCases = JSON.parse(fs.readFileSync(new URL('data/home-cases.json', root), 'utf8'));
assert.ok(Array.isArray(homeCases), 'home cases data is a JSON array');
const hasApprovedCases = homeCases.some(entry => entry !== null && typeof entry === 'object' && entry.publishApproved === true);
const editions = [
  {
    name: 'Traditional Chinese', route: '/', lang: 'zh-Hant-HK',
    casesHeading: '客戶驗樓分享',
    keyword: /^香港(?:住宅)?驗樓服務/, inspection: /驗樓/, property: /新樓收樓.*二手樓驗樓.*裝修驗收/,
    deposit: /毋須訂金/, report: /驗樓完成後\s*2\s*個工作天內.*PDF.*報告/, payment: /收到報告後才付款/,
    headings: [
      /新樓.*二手樓.*裝修驗收/, '住宅驗樓檢查清單', '點解揀雅博獨立驗樓師？', '驗樓服務收費',
      '驗樓流程：由預約到收報告', '網誌／最新優惠', '常見問題', '雅博工程公司', '尋求合作', '用 WhatsApp 預約上門驗樓',
    ],
    serviceHeading: /新樓.*二手樓.*裝修驗收/,
    cardLabels: [[/新樓.*(?:檢查|驗收|驗樓)/], [/二手樓.*驗樓/], [/裝修.*驗收/]],
    feeLabel: '查看完整收費詳情',
  },
  {
    name: 'Simplified Chinese', route: '/zh-hans/', lang: 'zh-Hans',
    casesHeading: '客户验房分享',
    keyword: /^香港(?:住宅)?(?:验楼|验房)服务/, inspection: /验楼|验房/, property: /新房(?:收楼验房|交付|验收).*二手房验房.*装修验收/,
    deposit: /无需订金/, report: /验房完成后\s*2\s*个工作日内.*PDF.*报告/, payment: /收到报告后(?:再|才)付款/,
    headings: [
      /新房.*二手房.*装修验收/, '住宅验房检查清单', '为什么选择雅博的独立验房师？', '验房服务收费',
      '验房流程：从预约到领取报告', '博客／最新优惠', '常见问题', '雅博工程公司', '寻求合作', '通过 WhatsApp 预约上门验房',
    ],
    serviceHeading: /新房.*二手房.*装修验收/,
    cardLabels: [[/新房.*(?:验房|验收)/], [/二手房.*验房/], [/装修.*验收/]],
    feeLabel: '查看完整收费详情',
  },
];

// These templates use non-nested main/section/details/a/heading elements. Keep
// extraction small, but accept either quote style, whitespace and attribute order:
// the locale builder serializes attributes differently from the source template.
function decode(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (entity, code) => {
    if (code[0] === '#') {
      return String.fromCodePoint(code[1].toLowerCase() === 'x'
        ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10));
    }
    return { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }[code.toLowerCase()];
  });
}
function attributes(raw) {
  const result = Object.create(null);
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const [, name, double, single, bare] of raw.matchAll(pattern)) {
    result[name.toLowerCase()] = decode(double ?? single ?? bare ?? '');
  }
  return result;
}
function elements(html, tag) {
  const pattern = new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}\\s*>`, 'gi');
  return [...html.matchAll(pattern)].map(([, attrs, inner]) => ({ attrs: attributes(attrs), inner }));
}
function tags(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))]
    .map(([, attrs]) => attributes(attrs));
}
function text(html) {
  return decode(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}
function only(items, message) {
  assert.equal(items.length, 1, message);
  return items[0];
}
function hasClass(element, name) {
  return (element.attrs.class || '').split(/\s+/).includes(name);
}
function read(edition, page) {
  return fs.readFileSync(new URL(`${edition.route.slice(1)}${page}.html`, root), 'utf8');
}
function destination(edition, href) {
  assert.ok(href, 'link must have a nonblank href');
  return new URL(href, origin + edition.route);
}
function expectLink(html, label, edition, path) {
  const link = only(elements(html, 'a').filter(a => label instanceof RegExp ? label.test(text(a.inner)) : text(a.inner) === label), `one link named ${label}`);
  assert.equal(destination(edition, link.attrs.href).href, origin + path, `${label}: localized destination`);
  return link;
}

for (const edition of editions) {
  test(`${edition.name} home metadata leads with the local inspection keyword and preserves report/payment terms`, () => {
    const html = read(edition, 'index');
    const head = only(elements(html, 'head'), 'one document head').inner;
    assert.equal(only(tags(html, 'html'), 'one html element').lang, edition.lang);
    const title = text(only(elements(head, 'title'), 'one primary title').inner);
    assert.match(title, edition.keyword, 'primary residential inspection keyword leads the title');
    assert.ok(title.includes(brand), 'title includes the Chinese brand');
    const meta = (attribute, value) => only(tags(head, 'meta').filter(m => m[attribute] === value), value).content;
    const description = meta('name', 'description');
    assert.ok(description && description.trim(), 'description is nonblank');
    for (const pattern of [edition.property, edition.deposit, edition.report, edition.payment]) {
      assert.match(description, pattern);
    }
    for (const [attribute, prefix] of [['property', 'og'], ['name', 'twitter']]) {
      assert.equal(meta(attribute, `${prefix}:title`), title, `${prefix} title matches primary title`);
      assert.equal(meta(attribute, `${prefix}:description`), description, `${prefix} description matches primary description`);
    }
  });

  test(`${edition.name} home exposes one local H1 and all primary Chinese section headings in initial HTML`, () => {
    const html = read(edition, 'index');
    const h1 = only(elements(html, 'h1'), 'exactly one H1').inner;
    assert.equal(text(h1), '', 'no separately printed heading');
    const image = only(tags(h1, 'img'), 'the banner itself is the heading');
    assert.match(image.alt, edition.inspection);
    assert.doesNotMatch(image.alt, /驗窗|验窗|窗戶檢查|窗户检查/);
    if (edition.route === '/') assert.equal(image.alt, '專業驗樓服務，守護您的安居大業');
    const headingElements = elements(html, 'h2');
    const allH2 = headingElements.map(heading => text(heading.inner));
    const expected = [...edition.headings];
    expected.splice(8, 0, edition.casesHeading);
    assert.equal(allH2.length, expected.length, 'all requested homepage section headings and one experience invitation are present');
    expected.forEach((value, index) => value instanceof RegExp
      ? assert.match(allH2[index], value) : assert.equal(allH2[index], value));
    assert.equal(new Set(allH2).size, 11, 'all H2s are unique');
    const sections = elements(html, 'section').filter(section => section.attrs.id === 'client-cases');
    const labels = headingElements.filter(heading => heading.attrs.id === 'client-cases-title');
    assert.equal(sections.length, 1, 'one experience invitation section');
    assert.equal(labels.length, 1, 'no orphan case heading');
    const section = only(sections, 'one experience section');
    assert.equal(section.attrs['aria-labelledby'], 'client-cases-title');
    const title = only(elements(section.inner, 'h2'), 'one H2 inside the experience section');
    assert.equal(title.attrs.id, 'client-cases-title');
    assert.equal(text(title.inner), edition.casesHeading, 'composition title');
    assert.equal(headingElements[8].attrs.id, 'client-cases-title', 'experience invitation follows the about section');
    assert.deepEqual(headingElements[8], title, 'case H2 belongs to the labelled section');
    assert.equal(elements(section.inner, 'article').length,
      homeCases.filter(entry => entry?.publishApproved === true).length, 'only approved records have cards');
    if (!hasApprovedCases) assert.doesNotMatch(section.inner, /home-cases-grid|home-case--|<blockquote\b/,
      'no empty record list or fabricated quote');
    const h2 = [...allH2];
    h2.splice(8, 1);
    assert.equal(h2.length, 10, 'ten primary section H2s');
    assert.equal(new Set(h2).size, 10, 'H2s are unique');
    for (const heading of h2) assert.match(heading, /[\u3400-\u9fff]/, 'each H2 contains Chinese');
    edition.headings.forEach((value, index) => value instanceof RegExp
      ? assert.match(h2[index], value) : assert.equal(h2[index], value));
  });

  test(`${edition.name} home omits the hero action row and keeps contextual inspection links in the correct edition`, () => {
    const main = only(elements(read(edition, 'index'), 'main'), 'one main element').inner;
    const hero = only(elements(main, 'section').filter(s => hasClass(s, 'hero')), 'one hero section').inner;
    assert.ok(tags(hero, '[a-z][a-z0-9:-]*').every(tag =>
      !(tag.class || '').split(/\s+/).includes('hero-actions')), 'the entire action row is absent, not just hidden');
    const heroLinks = elements(hero, 'a');
    assert.ok(heroLinks.every(link => !hasClass(link, 'btn')), 'no CTA button remains in the hero');
    assert.ok(heroLinks.every(link => link.attrs.href !== whatsapp), 'no hero WhatsApp booking link remains');
    assert.ok(heroLinks.every(link => destination(edition, link.attrs.href).pathname !== `${edition.route}services.html`),
      'no hero services CTA remains');

    const serviceSection = only(elements(main, 'section').filter(section =>
      elements(section.inner, 'h2').some(h => edition.serviceHeading.test(text(h.inner)))), 'one service section');
    const cards = elements(serviceSection.inner, 'h3');
    assert.equal(cards.length, 4, 'three standard inspection cards plus a separate supervision enquiry');
    const ids = [['new'], ['secondhand'], ['renovation']];
    const serviceIds = tags(read(edition, 'services'), '[a-z][a-z0-9:-]*').map(tag => tag.id);
    cards.slice(0, ids.length).forEach((card, index) => {
      assert.equal(elements(card.inner, 'a').length, ids[index].length, 'card has its expected detail links');
      ids[index].forEach((id, linkIndex) => {
        expectLink(card.inner, edition.cardLabels[index][linkIndex], edition, `${edition.route}services.html#${id}`);
        assert.equal(serviceIds.filter(value => value === id).length, 1, `${id} exists once in this edition's services page`);
      });
    });
    const supervision = cards[3];
    assert.match(text(supervision.inner), /裝修監督|装修监理/);
    expectLink(supervision.inner, /裝修監督|装修监理/, edition, `${edition.route}services.html#supervision`);
    assert.equal(serviceIds.filter(value => value === 'supervision').length, 1, 'supervision exists once in this edition\'s services page');

    const pricing = only(elements(main, 'section').filter(section => section.attrs.id === 'home-pricing'), 'one pricing section').inner;
    assert.match(text(pricing), /3\.5/);
    assert.match(text(pricing), /1,500/);
    expectLink(pricing, edition.feeLabel, edition, `${edition.route}pricing.html`);
  });

  test(`${edition.name} home gives the header logo an accessible name and keeps the footer brand alt`, () => {
    const html = read(edition, 'index');
    const header = only(elements(html, 'header'), 'one header').inner;
    const logo = only(elements(header, 'a').filter(a => hasClass(a, 'logo')), 'one header logo link');
    assert.ok(logo.attrs['aria-label'] && logo.attrs['aria-label'].trim(), 'header logo has a nonblank accessible name');
    assert.ok(logo.attrs['aria-label'].includes(brand), 'accessible name identifies the brand');
    assert.equal(destination(edition, logo.attrs.href).href, origin + edition.route, 'logo points to its edition home');
    const image = only(tags(logo.inner, 'img'), 'one header logo image');
    assert.equal(image.alt, '', 'header image is decorative, not missing alt');
    assert.equal(destination(edition, image.src).pathname, '/assets/logo-icon.jpeg');
    const footer = only(elements(html, 'footer'), 'one footer').inner;
    const footerLogo = only(elements(footer, 'a').filter(a => hasClass(a, 'footer-logo')), 'one footer logo link');
    const footerImage = only(tags(footerLogo.inner, 'img'), 'one footer brand image');
    assert.ok(footerImage.alt && footerImage.alt.includes(brand), 'footer retains a nonblank brand alt');
    assert.equal(destination(edition, footerImage.src).pathname, '/assets/logo-full.jpeg');
  });
}
