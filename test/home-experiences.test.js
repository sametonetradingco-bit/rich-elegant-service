const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const editions = [
  ['zh-Hant', 'index.html'],
  ['English', 'en/index.html'],
  ['简体中文', 'zh-hans/index.html'],
];

for (const [language, file] of editions) {
  test(`${language} homepage omits the retired customer-sharing section`, () => {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(html,
      /HOME-CASES|client-cases|home-experience-share|home-cases-v1\.css|客戶驗樓分享|客户验房分享|Client inspection experiences/,
      'no case-sharing section, invitation or dedicated stylesheet is published');
    assert.ok(html.indexOf('id="home-about"') < html.indexOf('id="home-partnerships"'),
      'the About section flows directly into Partnerships');
  });
}
