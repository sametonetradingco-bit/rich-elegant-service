const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const editions = [
  {
    prefix: '', label: 'zh-Hant', days: /2\s*個工作天/,
    deadline: /2\s*個工作天內/, inspection: /驗樓(?:完成)?後/,
    why: /點解|為什麼|為何/, inspector: /驗樓師/,
    manual: /人手|人工|手動|親自/, each: /逐項|每項|每個/,
    check: /核對|覆核|檢查|核實/, notes: /現場(?:記錄|紀錄|筆記)/,
    photos: /照片|相片/, locations: /位置/, matching: /對照|核對|配對|對應|標[記示註注明]/,
    owner: /業主|你同(?:維|執)修師傅/, contractor: /(?:維|執)修(?:師傅|承辦商|承建商|工程人員)/,
  },
  {
    prefix: 'en/', label: 'en', days: /2 working days/i,
    deadline: /within 2 working days/i, inspection: /(?:after|of (?:completing )?)\s*(?:the )?(?:home )?inspection/i,
    why: /why/i, inspector: /inspector/i,
    manual: /manually|by hand/i, each: /each|every|item.by.item/i,
    check: /check|review|verif/i, notes: /(?:site|on-site|inspection) notes/i,
    photos: /photos?|photographs?/i, locations: /locations?/i,
    matching: /match|cross.check|cross.reference|mark|label|identify|identifies/i,
    owner: /(?:home|property)?owners?|you and your repair contractor/i, contractor: /repair (?:contractors?|workers?)/i,
  },
  {
    prefix: 'zh-hans/', label: 'zh-Hans', days: /2\s*个工作日/,
    deadline: /2\s*个工作日内/, inspection: /验房(?:完成)?后/,
    why: /为什么|为何/, inspector: /验房师|验楼师/,
    manual: /人工|人手|手动|亲自/, each: /逐项|每项|每个/,
    check: /核对|复核|检查|核实/, notes: /现场(?:记录|笔记)/,
    photos: /照片|相片/, locations: /位置/, matching: /对照|核对|配对|对应|标[记示注明]/,
    owner: /业主|你和维修师傅/, contractor: /维修(?:师傅|承包商|承建商|工程人员)/,
  },
];
const decode = value => value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (_, code) => {
  if (code.startsWith('#')) return String.fromCodePoint(code[1].toLowerCase() === 'x'
    ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10));
  return { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }[code.toLowerCase()];
});
const attributes = raw => Object.fromEntries([...raw.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
  .map(([, name, double, single, bare]) => [name.toLowerCase(), decode(double ?? single ?? bare ?? '')]));
const clean = html => html.replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
const text = html => decode(clean(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const read = (edition, page) => fs.readFileSync(path.join(root, edition.prefix, page), 'utf8');
const report = /\breports?\b|報告|报告/i;
const oldDeadline = /24\s*(?:[- ]?hours?|小時|小时)|twenty[- ]four\s+hours?/i;

function schemaStrings(value) {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(schemaStrings) : [];
}
function assertNoOldReportTiming(html, label) {
  // Separate block copy and sentences so a report paragraph cannot turn an
  // unrelated footer's 24-hour enquiry service into a false report promise.
  const visible = clean(html).replace(/<\/?(?:p|div|td|th|li|h[1-6]|section|footer|header|br)\b[^>]*>/gi, '\n');
  const copy = decode(visible.replace(/<[^>]*>/g, ' '));
  const strings = copy.split(/[\n。!?！？]|\.(?=\s|$)/).map(value => value.replace(/\s+/g, ' ').trim());
  for (const [, raw] of clean(html).matchAll(/<[a-z][\w:-]*\b([^>]*)>/gi)) {
    const attrs = attributes(raw);
    for (const name of ['content', 'alt', 'title', 'aria-label']) if (attrs[name]) strings.push(attrs[name]);
    if (attrs.href) strings.push(decodeURIComponent(attrs.href));
  }
  for (const [, raw, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (attributes(raw).type === 'application/ld+json') strings.push(...schemaStrings(JSON.parse(body)));
  }
  for (const copy of strings) {
    if (report.test(copy)) assert.doesNotMatch(copy, oldDeadline, `${label}: obsolete report deadline in ${copy}`);
  }
}

function turnaroundItem(html, page) {
  const markup = clean(html);
  const openings = [...markup.matchAll(/<([a-z][\w:-]*)\b([^>]*)>/gi)]
    .filter(([, , raw]) => attributes(raw).id === 'report-turnaround');
  assert.equal(openings.length, 1, `${page}: exactly one #report-turnaround, not a comment or script`);
  const opening = openings[0];
  const tag = opening[1].toLowerCase();
  assert.equal(tag, page.endsWith('index.html') ? 'details' : 'div', `${page}: ID belongs to the FAQ item itself`);
  const attrs = attributes(opening[2]);
  const expectedClass = tag === 'details' ? 'home-faq-item' : 'faq-item';
  assert.ok((attrs.class || '').split(/\s+/).includes(expectedClass), `${page}: actual visible FAQ component`);
  // Track ancestors and balanced same-name tags; standalone accordion answers
  // contain nested divs, so a non-greedy div regex would truncate the answer.
  const stack = [];
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  for (const token of markup.slice(0, opening.index).matchAll(/<(\/)?([a-z][\w:-]*)\b([^>]*)>/gi)) {
    const name = token[2].toLowerCase();
    if (token[1]) { if (stack.at(-1)?.name === name) stack.pop(); }
    else if (!voidTags.has(name) && !/\/\s*$/.test(token[3])) stack.push({ name, attrs: attributes(token[3]) });
  }
  for (const node of [...stack, { name: tag, attrs }]) {
    assert.ok(!Object.hasOwn(node.attrs, 'hidden'), `${page}: FAQ is not hidden`);
    assert.notEqual(node.attrs['aria-hidden'], 'true', `${page}: FAQ is accessible`);
    assert.doesNotMatch(node.attrs.style || '', /display\s*:\s*none|visibility\s*:\s*hidden/i, `${page}: FAQ is not CSS-hidden`);
  }
  assert.ok(stack.some(node => node.name === 'main'), `${page}: FAQ is in public main content`);
  let depth = 1;
  const start = opening.index + opening[0].length;
  for (const token of markup.slice(start).matchAll(new RegExp(`<(/)?${tag}\\b[^>]*>`, 'gi'))) {
    depth += token[1] ? -1 : 1;
    if (depth === 0) return markup.slice(start, start + token.index);
  }
  assert.fail(`${page}: unclosed FAQ item`);
}

for (const edition of editions) {
  const pages = fs.readdirSync(path.join(root, edition.prefix)).filter(page => page.endsWith('.html'));
  for (const page of pages) test(`${edition.prefix}${page}: no obsolete 24-hour report promise in public copy or SEO`, () => {
    assertNoOldReportTiming(read(edition, page), edition.prefix + page);
  });

  test(`${edition.label} homepage SEO, visible facts and report badge use two working days after inspection`, () => {
    const html = read(edition, 'index.html');
    for (const [attribute, value] of [['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']]) {
      const matches = [...html.matchAll(/<meta\b([^>]*)>/gi)].map(([, raw]) => attributes(raw))
        .filter(attrs => attrs[attribute] === value);
      assert.equal(matches.length, 1, `${value}: one description`);
      assert.match(matches[0].content, edition.deadline, `${value}: two working days, not calendar days`);
      assert.match(matches[0].content, edition.inspection, `${value}: clock starts after inspection`);
      assert.match(matches[0].content, report, `${value}: timing concerns report delivery`);
    }
    const badge = html.match(/<div\b[^>]*class=["'][^"']*\binspection-note\b[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
    assert.ok(badge, 'visible report badge exists');
    assert.match(badge[1], /<span\b[^>]*class=["']inspection-note-icon["'][^>]*>\s*2\s*<\/span>/i, 'badge number is 2');
    assert.match(text(badge[1]), edition.label === 'en' ? /working days.*report after inspection/i
      : edition.label === 'zh-Hant' ? /個工作天內交付報告/ : /个工作日内交付报告/);
  });

  for (const page of ['index.html', 'faq.html']) test(`${edition.prefix}${page}: one visible turnaround FAQ explains manual item-by-item report checks`, () => {
    const item = turnaroundItem(read(edition, page), edition.prefix + page);
    const questionTag = page === 'index.html' ? 'summary' : 'button';
    const questions = [...item.matchAll(new RegExp(`<${questionTag}\\b[^>]*>([\\s\\S]*?)<\\/${questionTag}>`, 'gi'))];
    assert.equal(questions.length, 1, 'one question in the turnaround item');
    const question = text(questions[0][1]);
    assert.match(question, edition.why, 'explains why, rather than duplicating the delivery-date FAQ');
    assert.match(question, edition.days, 'localized working-day terminology in question');
    const answers = [...item.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)];
    assert.ok(answers.length, 'substantive answer exists in initial HTML');
    const answer = answers.map(([, body]) => text(body)).join(' ');
    for (const field of ['inspector', 'manual', 'each', 'check', 'notes', 'photos', 'locations', 'matching', 'owner', 'contractor']) {
      assert.match(answer, edition[field], `answer explains ${field}`);
    }
    assert.doesNotMatch(answer, /改善建議|改善建议|(?:recommendations?|advice|suggestions?)\s+(?:for|on|about)\s+(?:improvement|rectification|remedial|repair)/i,
      'answer does not retain the former promise of rectification advice');
  });
}

test('report timing guard permits unrelated 24-hour cancellation and enquiry rules', () => {
  assertNoOldReportTiming('<p>Receive your report within 2 working days after inspection.</p><p>Please cancel appointments at least 24 hours in advance.</p><footer>Telephone enquiries answered 24 hours a day.</footer>', 'English fixture');
  assertNoOldReportTiming('<p>驗樓後 2 個工作天內交付報告。</p><p>取消預約請提前 24 小時通知。</p><footer>24 小時接聽電話及 WhatsApp</footer>', 'Traditional Chinese fixture');
  assertNoOldReportTiming('<p>验房后 2 个工作日内交付报告。</p><p>取消预约请提前 24 小时通知。</p><footer>24 小时接听电话及 WhatsApp</footer>', 'Simplified Chinese fixture');
});

test('report timing guard rejects old visible, footer, metadata, schema and split-inline report claims', () => {
  for (const fixture of [
    '<p>Report delivered within 24 hours after inspection.</p>',
    '<footer>24 小時內交付報告</footer>',
    '<p>报告在 24 小时内交付。</p>',
    '<meta name="description" content="PDF report within 24 hours">',
    '<script type="application/ld+json">{"@type":"Service","description":"Report within 24 hours"}</script>',
    '<p><strong>24 hours</strong><span> to receive your report</span></p>',
  ]) assert.throws(() => assertNoOldReportTiming(fixture, 'regression fixture'), assert.AssertionError, fixture);
});
