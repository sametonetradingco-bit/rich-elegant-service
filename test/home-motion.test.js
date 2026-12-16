const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

for (const prefix of ['', 'en/', 'zh-hans/']) {
  test(`${prefix || 'zh-HK'} homepage: individually revealed entries with stable section links`, () => {
    const html = read(`${prefix}index.html`);
    for (const [kind, selector, count] of [['services', 'card', 4], ['process', 'step', 4]]) {
      const section = html.match(new RegExp(`<section\\b(?=[^>]*id="home-${kind}")[^>]*>[\\s\\S]*?<\\/section>`))[0];
      assert.ok(section.includes(`aria-labelledby="home-${kind}-title"`));
      assert.ok(section.includes(`id="home-${kind}-title"`));
      assert.equal((section.match(new RegExp(`class="${selector} fb-enter"`, 'g')) || []).length, count);
      assert.doesNotMatch(section, /class="[^"]*fade-in|<[^>]*class="(?:step|card) fb-enter"[^>]*\s(?:hidden|aria-hidden="true")(?=[\s>])/);
      if (kind === 'services') {
        const headings = [...section.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)];
        assert.equal(headings.length, 4, 'one heading per each of the four service cards');
        headings.forEach(([, heading], index) => {
          const links = [...heading.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
          assert.equal(links.length, 1, 'each card describes one service, not a bundled pair');
          const url = new URL(links[0][1], `https://inspection.test/${prefix}`);
          const detailPaths = ['new-flat-inspection.html', 'resale-property-inspection.html', 'renovation-inspection.html', 'services.html'];
          assert.equal(url.pathname, `/${prefix}${detailPaths[index]}`);
          assert.equal(url.hash, index === 3 ? '#supervision' : '');
        });
      }
    }
  });
}
