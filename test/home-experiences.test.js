const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const records = JSON.parse(read('data/home-cases.json'));
const approved = records.filter(record => record?.publishApproved === true);
const editions = [
  { prefix: '', title: '客戶驗樓分享', action: '用 WhatsApp 分享驗樓經驗',
    prefill: '你好，我想分享搵雅博驗樓嘅經驗。', types: /新樓收樓、二手樓驗樓或裝修驗收/, consent: /得到你同意後/ },
  { prefix: 'en/', title: 'Client inspection experiences', action: 'Share your inspection experience on WhatsApp',
    prefill: 'Hello, I would like to share my inspection experience with Rich Elegant.', types: /new flat handover, resale home or renovation inspection/, consent: /only publish it on our website with your permission/ },
  { prefix: 'zh-hans/', title: '客户验房分享', action: '通过 WhatsApp 分享验房经历',
    prefill: '您好，我想分享找雅博验房的经历。', types: /新房交付、二手房验房或装修验收/, consent: /征得您同意后/ },
];

for (const edition of editions) {
  test(`${edition.prefix || 'zh-Hant'}: honest experience invitation, separate from booking and publication consent`, () => {
    const html = read(`${edition.prefix}index.html`);
    const slot = html.match(/<!-- HOME-CASES:BEGIN -->([\s\S]*?)<!-- HOME-CASES:END -->/);
    assert.ok(slot, 'existing generated slot is used');
    const section = slot[1];
    assert.equal((section.match(/<section\b/g) || []).length, 1);
    assert.equal((section.match(/<h2\b/g) || []).length, 1);
    assert.ok(section.includes(`<h2 id="client-cases-title">${edition.title}</h2>`));
    assert.match(section, /aria-labelledby="client-cases-title"/);
    assert.ok(html.indexOf('id="home-about"') < slot.index, 'after about');
    assert.ok(slot.index < html.indexOf('id="home-partnerships"'), 'before partnerships');
    const links = [...section.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)];
    assert.equal(links.length, 1, 'one feedback action');
    assert.equal(links[0][2], edition.action);
    const href = links[0][1].match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&');
    const url = new URL(href);
    assert.equal(url.origin + url.pathname, 'https://wa.me/85291843154');
    assert.deepEqual([...url.searchParams], [['text', edition.prefill]], 'short unsent localized feedback draft only');
    assert.equal(url.hash, '');
    assert.match(section, edition.types, 'includes resale, not only handover/renovation');
    assert.match(section, edition.consent, 'separate permission before display');
    assert.doesNotMatch(section, /<form\b|<script\b|onclick=|aria-hidden|hidden=|fade-in|fb-enter|btn-whatsapp/);
    assert.equal((section.match(/<article\b/g) || []).length, approved.length, 'approved record count, never invented cards');
    if (!approved.length) {
      assert.doesNotMatch(section, /<article\b|<blockquote\b|<h3\b|home-cases-grid|home-case--|coming soon|即將|即将|testimonial|rating|badge/i);
    }
    assert.equal((html.match(/href="\/css\/home-cases-v1.css"/g) || []).length, 1);
    const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
    assert.doesNotMatch(JSON.stringify(graph), /"(?:Review|AggregateRating|review|aggregateRating)"/, 'invitation creates no review/rating structured data');
    assert.equal((html.match(/class="btn btn-whatsapp"/g) || []).length, 2, 'booking and partnership WhatsApp actions are present');
    assert.equal((html.match(/class="whatsapp-float"/g) || []).length, 1, 'existing floating contact count is unchanged');
  });
}

test('experience stylesheet is homepage-only and action sizing is scoped', () => {
  for (const prefix of ['', 'en/', 'zh-hans/']) {
    for (const page of ['services', 'pricing', 'process', 'faq', 'about', 'articles', 'not-found']) {
      assert.doesNotMatch(read(`${prefix}${page}.html`), /home-cases-v1\.css|home-experience-share/);
    }
  }
  const css = read('css/home-cases-v1.css');
  assert.match(css, /#client-cases \.home-experience-share\s*\{[^}]*min-height:\s*48px/);
  assert.match(css, /#client-cases \.home-experience-share:focus-visible/);
  assert.match(css, /max-width:\s*100%/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(css, /display:\s*none|opacity:\s*0|visibility:\s*hidden/);
});
