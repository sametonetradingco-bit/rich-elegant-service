const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const origin = 'https://website-virid-eta-qxoixeg218.vercel.app';
const alternates = { 'zh-Hant': '/services.html', 'zh-Hans': '/zh-hans/services.html', en: '/en/services.html', 'x-default': '/services.html' };
const locales = [
  { dir: '', checklist: /清單/, geography: /香港/, seepage: /(?:滲水|漏水).*?(?:跡象|痕跡|水跡)/, tiles: /(?:地磚|瓷磚|磁磚)/,
    headings: [/新(?:樓|屋).*?(?:驗收|檢查|驗樓)/, /二手(?:樓|屋).*?(?:驗收|檢查|驗樓)/, /裝修.*?(?:驗收|檢查)/] },
  { dir: 'zh-hans', checklist: /清单/, geography: /香港/, seepage: /(?:渗水|漏水).*?(?:迹象|痕迹|水迹)/, tiles: /(?:地砖|瓷砖)/,
    headings: [/新(?:房|楼).*?(?:验收|检查|验房)/, /二手(?:房|楼).*?(?:验收|检查|验房)/, /装修.*?(?:验收|检查)/] },
  { dir: 'en', checklist: /\bchecklist\b/i, geography: /\bHong Kong\b/i, seepage: /(?:signs?\s+of\s+(?:water\s+)?(?:seepage|ingress|leak(?:age|s)?)|(?:seepage|ingress|leak(?:age|s)?)\s+signs?)/i, tiles: /\btiles?\b/i,
    headings: [/(?:new[- ]build|new (?:home|flat)).*?(?:inspection|handover|checks?)/i, /(?:resale|second[- ]hand).*?(?:inspection|checks?)/i, /renovation.*?(?:inspection|handover|checks?)/i] },
];
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const text = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)].map(m => [m[1].toLowerCase(), m[3]]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => attrs(m[0]));
function one(values, label) {
  assert.equal(values.length, 1, `Expected one ${label}`);
  return values[0];
}
function element(html, name) {
  return one([...html.matchAll(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}\\s*>`, 'gi'))].map(m => m[1]), name);
}
function meta(head, key) {
  return one(tags(head, 'meta').filter(a => a.name === key || a.property === key), key).content;
}

for (const locale of locales) {
  const route = `/${locale.dir ? `${locale.dir}/` : ''}services.html`;
  test(`${route} targets localized inspection checklist searches`, () => {
    const html = read(route.slice(1));
    const head = element(html, 'head');
    const main = element(html, 'main');
    const title = text(element(head, 'title'));
    const h1 = text(element(main, 'h1'));
    const description = meta(head, 'description');
    assert.match(title, locale.checklist);
    assert.match(h1, locale.checklist);
    assert.match(title, locale.geography);
    assert.match(description, locale.seepage);
    assert.match(description, locale.tiles);
    assert.equal(tags(head, 'meta').filter(a => a.name?.toLowerCase() === 'keywords').length, 0);
    for (const page of ['index.html', 'pricing.html']) {
      const other = read(path.join(locale.dir, page));
      assert.notEqual(title, text(element(element(other, 'head'), 'title')), `Distinct title from ${page}`);
      assert.notEqual(h1, text(element(element(other, 'main'), 'h1')), `Distinct H1 from ${page}`);
      assert.notEqual(description, meta(element(other, 'head'), 'description'), `Distinct description from ${page}`);
    }
    const links = tags(head, 'link');
    const canonical = one(links.filter(a => a.rel === 'canonical'), 'canonical').href;
    assert.equal(canonical, origin + route);
    assert.equal(meta(head, 'og:url'), canonical);
    for (const prefix of ['og', 'twitter']) {
      assert.equal(meta(head, `${prefix}:title`), title);
      assert.equal(meta(head, `${prefix}:description`), description);
    }
    assert.ok(meta(head, 'og:image'));
    assert.equal(meta(head, 'twitter:image'), meta(head, 'og:image'));
    const alternateLinks = links.filter(a => a.rel === 'alternate');
    assert.equal(alternateLinks.length, 4);
    for (const [language, url] of Object.entries(alternates)) {
      assert.equal(one(alternateLinks.filter(a => a.hreflang === language), language).href, origin + url);
    }
    const sections = [...main.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)];
    for (const [index, id] of ['new', 'secondhand', 'renovation'].entries()) {
      const section = one(sections.filter(m => attrs(m[1]).id === id), `main section #${id}`)[2];
      assert.match(text(element(section, 'h2')), locale.headings[index]);
    }
    assert.equal(sections.filter(m => ['new', 'secondhand', 'renovation'].includes(attrs(m[1]).id)).length, 3);
    assert.equal(sections.filter(m => attrs(m[1]).id === 'window').length, 0, 'no retired standalone section');
    const indexNav = one([...main.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav\s*>/gi)]
      .filter(m => (attrs(m[1]).class || '').split(/\s+/).includes('fb-index')), 'service jump index')[2];
    assert.deepEqual(tags(indexNav, 'a').map(a => a.href), ['#new', '#secondhand', '#renovation'], 'exactly three ordered category jumps');
    const contacts = tags(main, 'a').map(a => a.href);
    assert.ok(contacts.includes('https://wa.me/85264127082'), 'Preserve WhatsApp CTA in main');
    assert.ok(contacts.includes('tel:+85264127082'), 'Preserve phone CTA in main');
  });
}
