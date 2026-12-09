const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const root = new URL('../', `file://${__filename}`);
const origin = 'https://homepage.test';
const whatsapp = 'https://wa.me/85264127082';
const brand = '雅博工程公司';
const homeCases = JSON.parse(fs.readFileSync(new URL('data/home-cases.json', root), 'utf8'));
assert.ok(Array.isArray(homeCases), 'home cases data is a JSON array');
const hasApprovedCases = homeCases.some(entry => entry !== null && typeof entry === 'object' && entry.publishApproved === true);
const editions = [
  {
    name: 'Traditional Chinese', route: '/', lang: 'zh-Hant-HK',
    casesHeading: '客戶個案與評語',
    examplesHeading: '驗樓示例：現場發現與跟進', simulatedLabel: /模擬/,
    keyword: '香港驗樓服務', inspection: /驗樓/, property: /新樓收樓.*二手樓驗樓.*裝修驗收/,
    deposit: /毋須訂金/, report: /24\s*小時內.*PDF.*報告/, payment: /收到報告後才付款/,
    headings: [
      '住宅驗樓檢查清單', '新樓、二手樓、裝修驗收及驗窗', '點解揀雅博獨立驗樓師？',
      '驗樓流程：由預約到收報告', '驗樓收費、需時及報告：常見問題', '用 WhatsApp 預約上門驗樓',
    ],
    heroLabel: '查看驗樓及驗窗服務', whatsappLabel: '立即預約驗樓',
    cardLabels: [['新樓收樓檢查'], ['二手樓驗樓', '裝修完工驗收'], ['一般驗窗服務']],
    feeQuestion: '驗樓費用點樣計？', feeLabel: '查看驗樓收費及計價例子',
  },
  {
    name: 'Simplified Chinese', route: '/zh-hans/', lang: 'zh-Hans',
    casesHeading: '客户个案与评语',
    examplesHeading: '验房示例：现场发现与跟进', simulatedLabel: /模拟/,
    keyword: '香港验楼服务', inspection: /验楼|验房/, property: /新房收楼验房.*二手房验房.*装修验收/,
    deposit: /无需订金/, report: /24\s*小时内.*PDF.*报告/, payment: /收到报告后再付款/,
    headings: [
      '住宅验房检查清单', '新房验收、二手房验房、装修验收及窗户检查', '为什么选择雅博的独立验房师？',
      '验房流程：从预约到领取报告', '验房费用、时长及报告：常见问题', '通过 WhatsApp 预约上门验房',
    ],
    heroLabel: '查看验楼及窗户检查服务', whatsappLabel: '立即预约验房',
    cardLabels: [['新房收楼验房'], ['二手房验房', '装修完工验收'], ['窗户检查服务']],
    feeQuestion: '验房费用如何计算？', feeLabel: '查看验房收费及计费示例',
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
  const link = only(elements(html, 'a').filter(a => text(a.inner) === label), `one link named ${label}`);
  assert.equal(destination(edition, link.attrs.href).href, origin + path, `${label}: localized destination`);
  return link;
}

for (const edition of editions) {
  test(`${edition.name} home metadata leads with the local inspection keyword and preserves report/payment terms`, () => {
    const html = read(edition, 'index');
    const head = only(elements(html, 'head'), 'one document head').inner;
    assert.equal(only(tags(html, 'html'), 'one html element').lang, edition.lang);
    const title = text(only(elements(head, 'title'), 'one primary title').inner);
    assert.ok(title.startsWith(edition.keyword), 'primary keyword leads the title');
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

  test(`${edition.name} home exposes one local H1, six unchanged core H2s and the mandatory examples H2 in initial HTML`, () => {
    const html = read(edition, 'index');
    const h1 = text(only(elements(html, 'h1'), 'exactly one H1').inner);
    assert.match(h1, /香港住宅/);
    assert.match(h1, edition.inspection);
    const headingElements = elements(html, 'h2');
    const allH2 = headingElements.map(heading => text(heading.inner));
    const expected = [...edition.headings];
    expected.splice(3, 0, edition.examplesHeading);
    if (hasApprovedCases) expected.splice(3, 0, edition.casesHeading);
    assert.deepEqual(allH2, expected, 'approved cases stay fourth, examples follow them and precede process');
    assert.equal(new Set(allH2).size, hasApprovedCases ? 8 : 7, 'all H2s are unique');
    const sections = elements(html, 'section').filter(section => section.attrs.id === 'client-cases');
    const labels = headingElements.filter(heading => heading.attrs.id === 'client-cases-title');
    assert.equal(sections.length, hasApprovedCases ? 1 : 0, 'section follows strict JSON boolean approval');
    assert.equal(labels.length, hasApprovedCases ? 1 : 0, 'no orphan case heading');
    if (hasApprovedCases) {
      const section = only(sections, 'one approved cases section');
      assert.equal(section.attrs['aria-labelledby'], 'client-cases-title');
      const title = only(elements(section.inner, 'h2'), 'one H2 inside the cases section');
      assert.equal(title.attrs.id, 'client-cases-title');
      assert.equal(text(title.inner), edition.casesHeading, 'renderer contract title');
      assert.equal(headingElements[3].attrs.id, 'client-cases-title', 'extra H2 is fourth');
      assert.deepEqual(headingElements[3], title, 'fourth H2 belongs to the labelled section');
    }
    const h2 = [...allH2];
    if (hasApprovedCases) h2.splice(3, 1);
    assert.equal(h2.length, 7, 'exactly seven nonoptional H2s');
    assert.equal(new Set(h2).size, 7, 'mandatory H2s are unique');
    for (const heading of h2) assert.match(heading, /[\u3400-\u9fff]/, 'each H2 contains Chinese');
    assert.equal(h2.splice(3, 1)[0], edition.examplesHeading, 'examples are inserted after independence');
    assert.deepEqual(h2, edition.headings, 'all six literal checklist, services, independence, process, fees/report and booking headings remain unchanged');
  });

  test(`${edition.name} home has three visible simulated example articles, not client reviews`, () => {
    const html = read(edition, 'index');
    const main = only(elements(html, 'main'), 'one main element').inner;
    const sections = elements(main, 'section');
    const section = only(sections.filter(s => s.attrs.id === 'inspection-examples'), 'one always-present examples section');
    assert.equal(section.attrs['aria-labelledby'], 'inspection-examples-title');
    const heading = only(elements(section.inner, 'h2'), 'one example section H2');
    assert.equal(heading.attrs.id, 'inspection-examples-title');
    assert.equal(text(heading.inner), edition.examplesHeading);
    assert.equal(elements(html, 'h2').filter(h => h.attrs.id === heading.attrs.id).length, 1, 'one unique section label');
    const index = sections.indexOf(section);
    if (hasApprovedCases) assert.equal(sections[index - 1].attrs.id, 'client-cases', 'approved cases immediately precede examples');
    else assert.equal(text(only(elements(sections[index - 1].inner, 'h2'), 'previous section H2').inner), edition.headings[2], 'without approved cases examples immediately follow why-us');
    assert.equal(text(only(elements(sections[index + 1].inner, 'h2'), 'next section H2').inner), edition.headings[3], 'process immediately follows examples');
    const articles = elements(section.inner, 'article');
    const disclaimer = text(section.inner.slice(0, section.inner.indexOf('<article')));
    assert.match(disclaimer, edition.simulatedLabel, 'section introduction identifies simulated-only mode');
    assert.match(disclaimer, /並非.*實際.*個案.*客戶評語|并非.*实际.*案例.*客户评价/, 'introduction explicitly disclaims real cases and customer reviews');
    assert.equal(articles.length, 3, 'three articles exist in raw markup');
    for (const article of articles) {
      const labelTags = [...article.inner.matchAll(/<([a-z][a-z0-9:-]*)\b([^>]*)>/gi)]
        .filter(([, , attrs]) => (attributes(attrs).class || '').split(/\s+/).includes('example-label'));
      const labelTag = only(labelTags, 'each article has its own example-label');
      const labelMarkup = article.inner.slice(labelTag.index);
      const label = only(elements(labelMarkup, labelTag[1]).slice(0, 1), 'one label element');
      assert.match(text(label.inner), edition.simulatedLabel, 'label explicitly identifies simulated-only copy');
      assert.ok(text(only(elements(article.inner, 'h3'), 'one H3 per example').inner), 'example title is nonblank');
    }
    const raw = JSON.stringify(section.attrs) + section.inner;
    assert.doesNotMatch(raw, /<(?:blockquote|q|cite|script)\b|application\/ld\+json|schema\.org\/(?:Review|AggregateRating)|\b(?:reviewRating|aggregateRating|ratingValue|reviewBody)\b|[★☆⭐]|(?:quote|review|rating|star|attribution|author)[-_]/i, 'no quotation, review schema, stars or attributions in examples');
    for (const tag of [section.attrs, ...tags(section.inner, '[a-z][a-z0-9:-]*')]) {
      for (const key of ['class', 'itemprop', 'itemtype', 'rel']) {
        assert.doesNotMatch(tag[key] || '', /quote|review|rating|star|attribution|author/i, 'no testimonial attribution, review schema or rating attributes');
      }
      assert.ok(!Object.hasOwn(tag, 'hidden'), 'no hidden attribute');
      assert.notEqual(tag['aria-hidden'], 'true', 'example content is accessible');
      assert.ok(!(tag.class || '').split(/\s+/).includes('fade-in'), 'no JavaScript-dependent visibility');
      assert.doesNotMatch(tag.style || '', /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b/i, 'no inline hiding');
    }
  });

  test(`${edition.name} home keeps the hero WhatsApp CTA and six contextual links in the correct edition`, () => {
    const main = only(elements(read(edition, 'index'), 'main'), 'one main element').inner;
    const hero = only(elements(main, 'section').filter(s => hasClass(s, 'hero')), 'one hero section').inner;
    const primary = only(elements(hero, 'a').filter(a => hasClass(a, 'btn-primary')), 'one primary hero CTA');
    assert.equal(primary.attrs.href, whatsapp, 'hero WhatsApp number and URL are unchanged');
    assert.equal(text(primary.inner), edition.whatsappLabel, 'localized WhatsApp CTA text is unchanged');
    expectLink(hero, edition.heroLabel, edition, `${edition.route}services.html`);

    const serviceSection = only(elements(main, 'section').filter(section =>
      elements(section.inner, 'h2').some(h => text(h.inner) === edition.headings[1])), 'one service section');
    const cards = elements(serviceSection.inner, 'h3');
    assert.equal(cards.length, 3, 'three service card headings');
    const ids = [['new'], ['secondhand', 'renovation'], ['window']];
    const serviceIds = tags(read(edition, 'services'), '[a-z][a-z0-9:-]*').map(tag => tag.id);
    cards.forEach((card, index) => {
      assert.equal(elements(card.inner, 'a').length, ids[index].length, 'card has its expected detail links');
      ids[index].forEach((id, linkIndex) => {
        expectLink(card.inner, edition.cardLabels[index][linkIndex], edition, `${edition.route}services.html#${id}`);
        assert.equal(serviceIds.filter(value => value === id).length, 1, `${id} exists once in this edition's services page`);
      });
    });

    const feeAnswer = only(elements(main, 'details').filter(details =>
      elements(details.inner, 'summary').some(summary => text(summary.inner) === edition.feeQuestion)), 'one fee FAQ');
    const answer = only(elements(feeAnswer.inner, 'p'), 'one fee answer paragraph').inner;
    assert.match(text(answer), /3\.5/);
    assert.match(text(answer), /1,500/);
    expectLink(answer, edition.feeLabel, edition, `${edition.route}pricing.html`);
    expectLink(main, edition.feeLabel, edition, `${edition.route}pricing.html`);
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
