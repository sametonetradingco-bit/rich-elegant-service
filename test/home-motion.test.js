const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

for (const prefix of ['', 'en/', 'zh-hans/']) {
  test(`${prefix || 'zh-HK'} homepage: individually revealed entries with stable section links`, () => {
    const html = read(`${prefix}index.html`);
    for (const [kind, selector, count] of [['services', 'card', 3], ['process', 'step', 4]]) {
      const section = html.match(new RegExp(`<section\\b(?=[^>]*id="home-${kind}")[^>]*>[\\s\\S]*?<\\/section>`))[0];
      assert.ok(section.includes(`aria-labelledby="home-${kind}-title"`));
      assert.ok(section.includes(`id="home-${kind}-title"`));
      assert.equal((section.match(new RegExp(`class="${selector} fb-enter"`, 'g')) || []).length, count);
      assert.doesNotMatch(section, /class="[^"]*fade-in|<[^>]*class="(?:step|card) fb-enter"[^>]*\s(?:hidden|aria-hidden="true")(?=[\s>])/);
    }
  });
}
