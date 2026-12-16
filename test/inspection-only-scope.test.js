const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const categories = ['new', 'secondhand', 'renovation'];
const homeCategories = [...categories, 'supervision'];
const editions = ['', 'en/', 'zh-hans/'];
const decode = value => value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (_, code) => {
  if (code.startsWith('#')) return String.fromCodePoint(code[1].toLowerCase() === 'x'
    ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10));
  return { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }[code.toLowerCase()];
});
const text = html => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const attributes = raw => Object.fromEntries([...raw.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
  .map(([, name, double, single, bare]) => [name.toLowerCase(), decode(double ?? single ?? bare)]));

// These are retired offers, not a ban on windows as a component of a home
// inspection. Door/window/glass condition checks must remain permissible.
const retiredClaims = [
  /(?:一般|獨立|独立|單獨|单独|另設|另设|另行|專項|专项)?驗窗(?:服務|報價|收費|檢查|項目)?/i,
  /(?:一般|獨立|独立|單獨|单独|另設|另设|另行|專項|专项)?验窗(?:服务|报价|收费|检查|项目)?/i,
  /窗[戶户](?:檢查|检查)(?:服務|服务|收費|收费|報價|报价)/i,
  /(?:查詢|查询|預約|预约|提供|專注|专注|另設|另设)[^。.!?]{0,45}窗[戶户](?:檢查|检查)/i,
  /(?:home|property|residential)\s+(?:inspection\s+)?(?:and|&)\s+window\s+inspections?/i,
  /\bwindow\s+inspections?\s+(?:services?|fees?|costs?|quotes?|quotations?|pricing)\b/i,
  /\b(?:book|request|offer|provide|specialis[ez]e?\s+in)\b[^.!?]{0,70}\bwindow\s+inspections?\b/i,
  /\b(?:standalone|independent|separate(?:ly)?|dedicated)\b[^.!?]{0,50}\bwindow\s+inspections?\b/i,
  /\bwindow\s+inspections?\b[^.!?]{0,70}\b(?:quoted|charged|priced)\s+separately\b/i,
  /(?:窗[戶户]|windows?)[^。.!?]{0,55}(?:數量|数量|number|types?)[^。.!?]{0,55}(?:報價|报价|收費|收费|quotes?|quotations?|pricing|fees?)/i,
  /(?:報價|报价|收費|收费|quotes?|quotations?|pricing|fees?)[^。.!?]{0,55}(?:數量|数量|number|types?)[^。.!?]{0,55}(?:窗[戶户]|windows?)/i,
];
const independentWindowHeading = /^(?:(?:general|standalone|independent)\s+)?(?:window(?:s|\s+(?:inspection|checks?))?|窗[戶户](?:問題|问题|檢查(?:相關)?|检查(?:相关)?)?|驗窗|验窗)(?:\s*(?:services?|fees?|pricing))?$/i;

function assertCopy(copy, label) {
  for (const pattern of retiredClaims) assert.doesNotMatch(copy, pattern, `${label}: retired commercial window claim`);
}
function schemaStrings(value) {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object') return [];
  return Object.values(value).flatMap(schemaStrings);
}
function assertInspectionOnly(html, label) {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  const markup = withoutComments.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  assertCopy(text(markup), `${label} visible copy (including footer and FAQs)`);
  for (const [, tag, raw] of markup.matchAll(/<([a-z][\w:-]*)\b([^>]*)>/gi)) {
    const attrs = attributes(raw);
    for (const name of ['content', 'alt', 'title', 'aria-label']) {
      if (attrs[name]) assertCopy(attrs[name], `${label} ${tag}[${name}]`);
    }
    for (const name of ['href', 'action']) {
      if (!attrs[name]) continue;
      const destination = new URL(attrs[name], 'https://inspection.test/');
      assert.notEqual(decodeURIComponent(destination.hash).toLowerCase(), '#window', `${label}: retired #window destination`);
      assertCopy(decodeURIComponent(attrs[name]), `${label} ${tag}[${name}] (including prefilled CTA)`);
    }
    assert.doesNotMatch(attrs.id || '', /^(?:window|window-inspection|window-service|window-pricing)$/i, `${label}: standalone window section`);
    assert.doesNotMatch(attrs.class || '', /\bwindow-pricing(?:-[\w-]+)?\b/i, `${label}: retired window fee component`);
  }
  for (const [, tag, inner] of markup.matchAll(/<(h[1-6]|summary|button)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const copy = text(inner).replace(/[：:].*$/, '').trim();
    assert.doesNotMatch(copy, independentWindowHeading, `${label}: independent window ${tag}`);
    assert.doesNotMatch(copy, /(?:how much|what (?:does|is)|when (?:is|should))[^?]*\bwindow inspection\b|窗[戶户](?:檢查|检查).*(?:收費|收费|包括|何時|何时)/i,
      `${label}: retired standalone window FAQ`);
  }
  for (const [, raw, body] of withoutComments.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (attributes(raw).type !== 'application/ld+json') continue;
    const schema = JSON.parse(body);
    for (const value of schemaStrings(schema)) {
      assertCopy(value, `${label} JSON-LD`);
      assert.doesNotMatch(value, independentWindowHeading, `${label}: independent window schema entry`);
      assert.doesNotMatch(value, /#window(?:$|[?&])/i, `${label}: retired schema destination`);
    }
  }
}

for (const prefix of editions) {
  // Enumerate every public template, including articles and 404, so adding a
  // new page cannot silently reintroduce the old footer or metadata claim.
  const pages = fs.readdirSync(path.join(root, prefix)).filter(name => name.endsWith('.html'));
  assert.ok(pages.length >= 8, `${prefix || 'zh-Hant'} public template coverage`);
  for (const page of pages) test(`${prefix}${page}: residential-only public commercial claims`, () => {
    assertInspectionOnly(fs.readFileSync(path.join(root, prefix, page), 'utf8'), prefix + page);
  });
  test(`${prefix || 'zh-Hant'} home lists supervision separately while footer and estimator keep three priced inspections`, () => {
    for (const page of pages.filter(name => name !== 'not-found.html')) {
      const html = fs.readFileSync(path.join(root, prefix, page), 'utf8');
      const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer\s*>/i);
      assert.ok(footer, `${page}: footer is present`);
      const serviceLinks = [...footer[1].matchAll(/<a\b([^>]*)>/gi)]
        .map(([, raw]) => new URL(attributes(raw).href, `https://inspection.test/${prefix}${page}`))
        .filter(url => ['new-flat-inspection.html', 'resale-property-inspection.html', 'renovation-inspection.html'].some(name => url.pathname.endsWith('/' + name)));
      assert.deepEqual(serviceLinks.map(url => url.pathname.split('/').pop()),
        ['new-flat-inspection.html', 'resale-property-inspection.html', 'renovation-inspection.html'], `${page}: three residential footer service pages`);
      for (const url of serviceLinks) assert.equal(url.pathname, `/${prefix}${url.pathname.split('/').pop()}`, `${page}: footer stays in its language`);
    }
    const home = fs.readFileSync(path.join(root, prefix, 'index.html'), 'utf8');
    const homeMain = home.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i);
    assert.ok(homeMain, 'home main is present');
    const homeLinks = [...homeMain[1].matchAll(/<a\b([^>]*)>/gi)]
      .map(([, raw]) => new URL(attributes(raw).href, `https://inspection.test/${prefix}index.html`));
    const homeServices = homeLinks.filter(url => ['new-flat-inspection.html', 'resale-property-inspection.html', 'renovation-inspection.html'].some(name => url.pathname.endsWith('/' + name)));
    assert.deepEqual(homeServices.map(url => url.pathname.split('/').pop()),
      ['new-flat-inspection.html', 'resale-property-inspection.html', 'renovation-inspection.html'], 'home advertises each priced inspection on its own page');
    const supervision = homeLinks.find(url => url.pathname.endsWith('/services.html') && url.hash === '#supervision');
    assert.ok(supervision, 'home keeps supervision as a separate enquiry');
    for (const url of [...homeServices, supervision]) assert.equal(url.pathname.startsWith(`/${prefix}`), true, 'home service links stay localized');
    const pricing = fs.readFileSync(path.join(root, prefix, 'pricing.html'), 'utf8');
    assert.doesNotMatch(text(pricing), /裝修監督|装修监理|renovation supervision/i, 'pricing: supervision is not presented as a priced inspection type');
    assert.doesNotMatch(pricing, /(?:id=["']supervision["']|services\.html#supervision)/i, 'pricing: no fourth estimate destination');
    const select = pricing.match(/<select\b(?=[^>]*id=["']fee-service["'])[^>]*>([\s\S]*?)<\/select\s*>/i);
    assert.ok(select, 'fee service selector is present');
    const values = [...select[1].matchAll(/<option\b([^>]*)>/gi)].map(([, raw]) => attributes(raw).value).filter(Boolean);
    assert.deepEqual(values, categories, 'only residential categories can be estimated');
  });
}

test('scope guard allows ordinary door/window checklist content in all three languages', () => {
  for (const copy of ['門窗、玻璃、窗框及五金檢查', '门窗、玻璃、窗框及五金检查',
    'Doors, windows and glass', 'Check window frames, glass, seals and hinges as part of the home inspection checklist.']) {
    assertInspectionOnly(`<section id="new"><h2>Home inspection checklist</h2><p>${copy}</p></section>`, copy);
  }
});

test('scope guard detects retired offers in visible copy, metadata, schema, fees and encoded CTAs', () => {
  const retired = [
    '<footer><p>專業驗樓及驗窗服務</p></footer>',
    '<meta name="description" content="窗户检查服务，另行报价">',
    '<script type="application/ld+json">{"@type":"Service","name":"Window inspection service"}</script>',
    '<script type="application/ld+json">{"name":"Window inspection","url":"/services.html#window"}</script>',
    '<section id="window"><h2>Windows</h2></section>',
    '<div class="window-pricing-callout"><p>Quoted separately.</p></div>',
    '<details><summary>How much does a window inspection cost?</summary><p>Contact us.</p></details>',
    '<p>Window inspections are quoted separately.</p>',
    '<p>按窗戶數量及類型另行報價。</p>',
    '<a href="/services.html#&#119;indow">Details</a>',
    '<a href="https://wa.me/85291843154?text=Request%20a%20window%20inspection%20quote">WhatsApp</a>',
    '<p>Request a window inspection quote</p>',
  ];
  for (const html of retired) assert.throws(() => assertInspectionOnly(html, 'regression fixture'), assert.AssertionError, html);
});
