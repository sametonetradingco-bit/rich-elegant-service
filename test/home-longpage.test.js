const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const pages = ['index.html', 'en/index.html', 'zh-hans/index.html'];
const orderedMarkers = [
  'id="home-services"',
  'id="inspection-scope"',
  'class="fb-why section',
  'id="home-pricing"',
  'id="home-process"',
  'id="home-articles"',
  'id="faq"',
  'id="home-about"',
  'id="home-partnerships"'
];

test('Homepage content follows the requested long-page order in all three languages', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    const positions = orderedMarkers.map(marker => html.indexOf(marker));
    assert.ok(positions.every(position => position >= 0), `${page} is missing a section marker`);
    assert.deepEqual(positions, positions.slice().sort((a, b) => a - b), `${page} sections are out of order`);
    assert.match(html, /home-longpage-v1\.css/);
    assert.match(html, /home-articles-v1\.js/);
    assert.match(html, /id="home-article-list"/);
    assert.doesNotMatch(html, /HOME-CASES|id="client-cases"|home-cases-v1\.css|home-experience-share/);
  }
});

test('Homepage blog/offers section uses the existing warm ivory background in all locales', () => {
  const css = fs.readFileSync(path.join(root, 'css/fieldbook-v1.css'), 'utf8');
  assert.match(css, /body > main:not\(\.admin-main\) > #home-articles\s*\{\s*background-color:\s*var\(--fb-bone\);\s*\}/);
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /id="home-articles"/, `${page} keeps the tinted blog/offers section hook`);
  }
});

test('Homepage About intro is left-aligned and all four value cards use warm backgrounds in every locale', () => {
  const css = fs.readFileSync(path.join(root, 'css/fieldbook-v1.css'), 'utf8');
  const longCss = fs.readFileSync(path.join(root, 'css/home-longpage-v1.css'), 'utf8');
  assert.match(css, /body > main:not\(\.admin-main\) > #home-about\s*\{\s*background-color:\s*var\(--fb-bone\);\s*\}/);
  assert.match(css, /body > main:not\(\.admin-main\) #home-about \.home-about-values \.card\s*\{\s*background-color:\s*#ebece2;\s*\}/);
  assert.match(css, /body > main:not\(\.admin-main\) #home-about \.home-about-coverage \.card\s*\{\s*background-color:\s*#ebece2;\s*\}/);
  assert.match(longCss, /\.home-about-intro\s*\{[^}]*margin:\s*0 0 34px;[^}]*text-align:\s*left;/);
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /class="home-about-coverage"/, `${page} retains the coverage section`);
    const aboutStart = html.indexOf('id="home-about"');
    const aboutEnd = html.indexOf('id="home-partnerships"', aboutStart);
    const about = html.slice(aboutStart, aboutEnd);
    const valuesStart = about.indexOf('class="card-grid home-about-values"');
    const coverageStart = about.indexOf('class="home-about-coverage"', valuesStart);
    const valueCards = about.slice(valuesStart, coverageStart);
    assert.equal((valueCards.match(/<article class="card">/g) || []).length, 4, `${page} retains four About value cards`);
  }
});

test('Homepage CSS cache keys stay synchronized across all three language editions', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.equal((html.match(/href="\/css\/home-longpage-v1\.css\?v=20261214-partnership-faq-left"/g) || []).length, 1, `${page} loads the updated homepage stylesheet exactly once`);
    assert.equal((html.match(/href="\/css\/fieldbook-v1\.css\?v=20261214-footer-spacing-price-bold"/g) || []).length, 1, `${page} loads the updated shared stylesheet exactly once`);
    assert.equal((html.match(/href="\/css\/inspection-comparison-v1\.css\?v=20261214-thumbs-up-right"/g) || []).length, 1, `${page} loads the updated comparison stylesheet exactly once`);
  }
});

test('Homepage payment note stays left-aligned with its pricing section', () => {
  const css = fs.readFileSync(path.join(root, 'css/home-longpage-v1.css'), 'utf8');
  assert.match(css, /\.home-payment-note\s*\{\s*margin-top:\s*34px;\s*margin-right:\s*auto;\s*margin-left:\s*0;\s*\}/);
});

test('Homepage partnership FAQ heading and content stay left-aligned', () => {
  const css = fs.readFileSync(path.join(root, 'css/home-longpage-v1.css'), 'utf8');
  assert.match(css, /\.home-partner-faq\s*\{[^}]*margin:\s*0;[^}]*text-align:\s*left;/);
});

test('Homepage lists all four declared services and keeps supervision copy in sync with its detail page', () => {
  const editions = [
    {home: 'index.html', detail: 'services.html', label: '裝修監督', copy: '想了解裝修監督點樣安排？可以透過 WhatsApp 講低工程進度，同埋你想跟進嘅項目。'},
    {home: 'en/index.html', detail: 'en/services.html', label: 'Renovation supervision', copy: 'For renovation supervision enquiries, tell us on WhatsApp what stage your project is at and what you would like us to follow up on.'},
    {home: 'zh-hans/index.html', detail: 'zh-hans/services.html', label: '装修监理', copy: '想了解装修监理的安排？可以通过 WhatsApp 告诉我们目前的工程进度，以及你希望跟进的项目。'}
  ];
  for (const edition of editions) {
    const home = fs.readFileSync(path.join(root, edition.home), 'utf8');
    const servicePage = fs.readFileSync(path.join(root, edition.detail), 'utf8');
    const homeStart = home.indexOf('id="home-services"');
    const homeEnd = home.indexOf('</section>', homeStart);
    const serviceSection = home.slice(homeStart, homeEnd);
    const prefix = edition.home.startsWith('en/') ? '/en/' : edition.home.startsWith('zh-hans/') ? '/zh-hans/' : '/';
    const destinations = [...serviceSection.matchAll(/href="([^"]+)"/g)].map(([, href]) => new URL(href, `https://inspection.test${prefix}`).pathname);
    assert.deepEqual(destinations, [
      `${prefix}new-flat-inspection.html`, `${prefix}resale-property-inspection.html`,
      `${prefix}renovation-inspection.html`, `${prefix}services.html`
    ], `${edition.home}: three intent pages and localized supervision link stay ordered`);
    assert.match(serviceSection, /services\.html#supervision/, `${edition.home}: supervision remains a separate enquiry`);
    assert.ok(serviceSection.includes(edition.label), `${edition.home}: supervision service is visible`);
    assert.ok(serviceSection.includes(edition.copy), `${edition.home}: supervision enquiry copy is present`);
    const detailStart = servicePage.indexOf('id="supervision"');
    const detailEnd = servicePage.indexOf('</section>', detailStart);
    assert.ok(servicePage.slice(detailStart, detailEnd).includes(edition.copy), `${edition.detail}: supervision copy matches the homepage`);
  }
});

test('Homepage provides the shared fee estimator in all three language editions', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /id="fee-estimator"/, `${page} has the estimator component`);
    assert.match(html, /href="\/css\/fee-estimator-v1\.css"/, `${page} loads estimator styles`);
    assert.match(html, /src="\/js\/fee-estimator-v1\.js\?v=20261212-limited-offer"/, `${page} loads estimator logic`);
  }
});

test('Homepage keeps service FAQs, omits preparation details and shows the partnership FAQ in all locales', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const faqStart = html.indexOf('id="faq"');
  const aboutStart = html.indexOf('id="home-about"', faqStart);
  const faq = html.slice(faqStart, aboutStart);
  assert.equal((faq.match(/<details\b(?=[^>]*\bclass="[^"]*\bhome-faq-item\b[^"]*")[^>]*>/g) || []).length, 15);
  assert.match(faq, /點解雅博要預 2 個工作天/);
  assert.match(faq, /預約毋須訂金/);
  const process = html.slice(html.indexOf('id="home-process"'), html.indexOf('id="home-articles"'));
  assert.doesNotMatch(process, /home-process-prep|驗樓當日準備/);
  const partnerships = html.slice(html.indexOf('id="home-partnerships"'), html.indexOf('</main>'));
  assert.match(partnerships, /class="home-partner-faq"/);
  assert.match(partnerships, /<h3>合作常見問題<\/h3>/);
  for (const page of pages) {
    const localized = fs.readFileSync(path.join(root, page), 'utf8');
    assert.doesNotMatch(localized, /home-process-prep/, `${page} omits the removed preparation block`);
    assert.match(localized, /class="home-partner-faq"/, `${page} shows the partnership FAQ on the homepage`);
  }
});

test('Homepage mirrors both localized partnership questions and answers from the dedicated page', () => {
  const editions = [
    {home: 'index.html', page: 'partnerships.html', heading: '合作常見問題'},
    {home: 'en/index.html', page: 'en/partnerships.html', heading: 'Partnership FAQs'},
    {home: 'zh-hans/index.html', page: 'zh-hans/partnerships.html', heading: '合作常见问题'}
  ];
  const details = markup => [...markup.matchAll(/<details\b[\s\S]*?<\/details\s*>/g)].map(([item]) => item.replace(/\s+/g, ' ').trim());
  for (const edition of editions) {
    const home = fs.readFileSync(path.join(root, edition.home), 'utf8');
    const homeStart = home.indexOf('id="home-partnerships"');
    const homeEnd = home.indexOf('</section>', homeStart);
    const section = home.slice(homeStart, homeEnd);
    const faqStart = section.indexOf('id="home-partner-faq"');
    assert.ok(faqStart >= 0, `${edition.home} places the FAQ inside the partnerships section`);
    const faq = section.slice(faqStart);
    assert.ok(faq.includes(`<h3>${edition.heading}</h3>`), `${edition.home} uses the localized FAQ heading`);
    const homeItems = details(faq);
    assert.equal(homeItems.length, 2, `${edition.home} shows both partnership questions`);

    const standalone = fs.readFileSync(path.join(root, edition.page), 'utf8');
    const standaloneStart = standalone.indexOf('id="partnership-faq"');
    const standaloneEnd = standalone.indexOf('</section>', standaloneStart);
    const standaloneItems = details(standalone.slice(standaloneStart, standaloneEnd));
    assert.deepEqual(homeItems, standaloneItems, `${edition.home} keeps both FAQ answers and links in sync`);
  }
});

test('Homepage provides the two published fee rates and preserves the photo-report delivery term', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const pricingStart = html.indexOf('id="home-pricing"');
  const processStart = html.indexOf('id="home-process"', pricingStart);
  const pricing = html.slice(pricingStart, processStart);
  assert.match(pricing, /class="price">3\.5/);
  assert.match(pricing, /class="price">4\.0/);
  assert.equal((pricing.match(/pricing-badge--limited/g) || []).length, 2);
  assert.match(pricing, /原價 \$3\.8\/呎 · 原價最低消費 \$1,800/);
  assert.match(pricing, /原價 \$4\.5\/呎 · 原價最低消費 \$1,800/);
  assert.match(pricing, /優惠最低消費 \$1,500/);
  assert.match(html, /2 個工作天內交付詳細圖文報告/);
  assert.match(html, /<h3>交付報告<\/h3>/);
});
