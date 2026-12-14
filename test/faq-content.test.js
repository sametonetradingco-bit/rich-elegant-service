const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const editions = [
  {
    prefix: '',
    phrases: [
      '服務包括詳細報告及專人解答。',
      '新樓驗收重點是交樓時的施工及設施狀況；二手樓驗收則檢查物業使用後的現況。',
      '我哋反覆檢查每一點，不會求快純粹在報告上剔出預設的問題。',
      '咁你同執修師傅就可以對住相片搵到相關位置，逐項跟進。',
      '所以，我哋需要時間寫報告。',
      '如無法在場，請預先與驗樓師確認安排，我們會在驗樓後向業主講解狀況。'
    ]
  },
  {
    prefix: 'en/',
    phrases: [
      'The service includes a detailed report and one-to-one advice from our inspector.',
      'A resale home inspection checks the property’s condition after use.',
      'We double-check every item instead of rushing through a preset checklist.',
      'match each issue to its location in the photos and follow up item by item.',
      'That is why we take the time to prepare the report.',
      'we will explain the findings to the owner after the inspection.'
    ]
  },
  {
    prefix: 'zh-hans/',
    phrases: [
      '服务包括详细报告及专人解答。',
      '新房验收重点是交房时的施工及设施状况；二手房验收则检查房屋使用后的现状。',
      '我们会反复检查每一项，不会为了求快而只在报告上勾选预设的问题。',
      '这样你和维修师傅就可以对照照片找到相关位置，逐项跟进。',
      '所以，我们需要时间撰写报告。',
      '请预先与验房师确认安排，我们会在验房后向业主讲解状况。'
    ]
  }
];

function visibleText(html) {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

for (const edition of editions) {
  test(`${edition.prefix || 'zh-Hant'} FAQ copy is synchronized on the homepage and FAQ page`, () => {
    for (const page of ['index.html', 'faq.html']) {
      const html = fs.readFileSync(path.join(root, edition.prefix, page), 'utf8');
      const copy = visibleText(html);
      for (const phrase of edition.phrases) {
        assert.ok(copy.includes(phrase), `${edition.prefix}${page} is missing: ${phrase}`);
      }
    }
  });
  test(`${edition.prefix || 'zh-Hant'} homepage no longer displays the all-FAQs button`, () => {
    const html = fs.readFileSync(path.join(root, edition.prefix, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /查看全部常見問題|查看全部常见问题|View all FAQs/i);
  });
}
