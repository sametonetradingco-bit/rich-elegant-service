const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const labels = {
  '': ['驗樓資格','裝修工程經驗','驗樓往績','檢驗工具','報價同額外收費','驗樓後跟進','圖文報告','獨立性'],
  'zh-hans/': ['验房资质','装修工程经验','验房经验','检测工具','报价和额外收费','验房后跟进','图文报告','独立性'],
  'en/': ['Qualifications','Renovation experience','Inspection track record','Inspection tools','Fees and extras','Follow-up questions','Inspection report','Independence']
};
for (const [dir, topics] of Object.entries(labels)) {
  test(`${dir || 'zh-Hant'} inspector comparison: eight personal-service criteria, localized headers and side-by-side differences`, () => {
    const html = read(dir + 'index.html');
    const section = html.match(/<section[^>]+class="fb-why section section-alt"[^>]*>([\s\S]*?)<\/section>/)[1];
    assert.match(section, /id="why-choose-us"/);
    const disclaimer = { '': '以下係雅博對部分驗樓公司嘅比較，唔代表所有同行。', 'zh-hans/': '以下是雅博对部分验房公司的比较，不代表所有同行。', 'en/': 'This is our comparison with some inspection providers in Hong Kong. It does not describe every provider.' };
    assert.ok(!section.includes(disclaimer[dir]), 'the comparison disclaimer is removed from each localized homepage');
    const table = section.match(/<table\b[^>]*aria-labelledby="why-choose-us"[^>]*>([\s\S]*?)<\/table>/)[1];
    const titles = [...table.matchAll(/<th\b[^>]*scope="col"[^>]*>([^<]*)<\/th>/g)].map(m => m[1]);
    const expected = { '': ['','我們','外面部份公司'], 'zh-hans/': ['','我们','外面部分公司'], 'en/': ['','Us','Some other companies'] };
    assert.deepEqual(titles, expected[dir]);
    assert.match(table, /<th\b(?=[^>]*scope="col")(?=[^>]*aria-label="[^"]+")[^>]*><\/th>/);
    const rows = [...table.matchAll(/<tr\b[^>]*>\s*<th\b[^>]*scope="row"[^>]*>([^<]+)<\/th>([\s\S]*?)<\/tr>/g)];
    assert.deepEqual(rows.map(m => m[1]), topics);
    for (const [, , body] of rows) {
      const cells = [...body.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/g)];
      assert.equal(cells.length, 2);
      const mobileLabels = cells.map(([, , content]) => content.match(/<span\b[^>]*class="compare-mobile-label"[^>]*>([^<]+)<\/span>/)?.[1]);
      assert.deepEqual(mobileLabels, titles.slice(1));
      assert.match(cells[0][2], /<span\b(?=[^>]*class="compare-thumbs-up")(?=[^>]*aria-hidden="true")[^>]*>👍<\/span>/);
      const mobileLabelEnd = cells[0][2].indexOf('</span>');
      const thumbIndex = cells[0][2].indexOf('👍');
      assert.ok(thumbIndex > mobileLabelEnd + '</span>'.length, 'thumb icon follows the mobile label and offer copy');
      assert.ok(cells[0][2].slice(mobileLabelEnd + '</span>'.length, thumbIndex).replace(/<[^>]*>/g, '').trim().length > 2, 'offer copy appears before the thumb icon');
      assert.doesNotMatch(cells[1][2], /compare-thumbs-up/);
      const visibleText = content => content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      assert.doesNotMatch(visibleText(cells[1][2]), /[?？]/u);
      assert.ok(visibleText(cells[0][2]).length > 2);
      assert.ok(visibleText(cells[1][2]).length > 2);
    }
    assert.match(rows[1][2], /15/); assert.match(rows[2][2], /10/); assert.match(rows[2][2], /1,000/);
    assert.ok(html.indexOf('class="inspection-comparison"') < html.indexOf('id="home-pricing"'));
    assert.doesNotMatch(table, /<blockquote/);
    const prices = { '': '收費混亂，坐地起價。', 'zh-hans/': '收费混乱，坐地起价。', 'en/': 'Unclear fees and on-the-spot price increases.' };
    assert.ok(rows[4][2].includes(prices[dir]), 'right column includes the owner-supplied pricing comparison');
    assert.match(html, /href="\/css\/inspection-comparison-v1\.css\?v=20261214-thumbs-up-right"/);
    const css = read('css/inspection-comparison-v1.css');
    const rowHeaderRule = css.match(/\.fb-why \.inspection-comparison \.inspect-compare-table tbody th\[scope="row"\]\s*\{([^}]*)\}/);
    assert.ok(rowHeaderRule, 'comparison row headers have a dedicated style rule');
    assert.match(rowHeaderRule[1], /text-align:\s*center\s*;/, 'comparison row headers are centered');
    assert.match(rowHeaderRule[1], /vertical-align:\s*middle\s*;/, 'comparison row headers are vertically centered');
    const thumbRule = css.match(/\.fb-why \.inspection-comparison \.compare-thumbs-up\s*\{([^}]*)\}/);
    assert.ok(thumbRule, 'thumb icons have a dedicated comparison-table style rule');
    assert.match(thumbRule[1], /margin-inline-start:\s*0\.35em\s*;/, 'thumb icons have readable spacing after the offer copy');
    assert.doesNotMatch(read(dir+'services.html'), /inspection-comparison-v1\.css/);
  });
}
