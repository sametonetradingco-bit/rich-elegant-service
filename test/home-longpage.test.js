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
  'id="client-cases"',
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

test('Homepage About and coverage areas use warm backgrounds and non-white coverage cards', () => {
  const css = fs.readFileSync(path.join(root, 'css/fieldbook-v1.css'), 'utf8');
  assert.match(css, /body > main:not\(\.admin-main\) > #home-about\s*\{\s*background-color:\s*var\(--fb-bone\);\s*\}/);
  assert.match(css, /body > main:not\(\.admin-main\) #home-about \.home-about-coverage \.card\s*\{\s*background-color:\s*#ebece2;\s*\}/);
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /class="home-about-coverage"/, `${page} retains the coverage section`);
  }
});

test('Homepage payment note stays left-aligned with its pricing section', () => {
  const css = fs.readFileSync(path.join(root, 'css/home-longpage-v1.css'), 'utf8');
  assert.match(css, /\.home-payment-note\s*\{\s*margin-top:\s*34px;\s*margin-right:\s*auto;\s*margin-left:\s*0;\s*\}/);
});

test('Homepage provides the shared fee estimator in all three language editions', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /id="fee-estimator"/, `${page} has the estimator component`);
    assert.match(html, /href="\/css\/fee-estimator-v1\.css"/, `${page} loads estimator styles`);
    assert.match(html, /src="\/js\/fee-estimator-v1\.js"/, `${page} loads estimator logic`);
  }
});

test('Homepage keeps service FAQs and omits the requested optional home-only blocks', () => {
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
  assert.doesNotMatch(partnerships, /home-partner-faq|合作與學驗樓常見問題/);
  for (const page of pages) {
    const localized = fs.readFileSync(path.join(root, page), 'utf8');
    assert.doesNotMatch(localized, /home-process-prep|home-partner-faq/, `${page} omits both optional home-only blocks`);
  }
});

test('Homepage provides the two published fee rates and preserves the photo-report delivery term', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const pricingStart = html.indexOf('id="home-pricing"');
  const processStart = html.indexOf('id="home-process"', pricingStart);
  const pricing = html.slice(pricingStart, processStart);
  assert.match(pricing, /class="price">3\.5/);
  assert.match(pricing, /class="price">4\.0/);
  assert.match(pricing, /最低消費 \$1,500/);
  assert.match(html, /2 個工作天內交付詳細圖文報告/);
  assert.match(html, /<h3>交付報告<\/h3>/);
});
