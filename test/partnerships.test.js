const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const editions = [
  { directory: '', label: '尋求合作', collaboration: /合作/, audiences: [/地產|代理/, /清潔/, /滅蟲|除蟲/, /搬運|搬屋|搬家/, /維修|修繕|執修/, /防水|防漏/],
    incoming: /(?:歡迎|可以)[^。]*雅博[^。]*(?:聯絡方法|聯絡資料|轉介)/,
    outgoing: /(?:雅博|我們|我哋)[^。]*(?:轉介|介紹|推薦)[^。]*(?:夥伴|服務商|你嘅服務)/,
    choice: /(?:客戶|客人)[^。]*(?:選擇|自行決定|自己決定)/, consent: /同意/, independent: /獨立[^。]*報告|報告[^。]*獨立/ },
  { directory: 'zh-hans', label: '寻求合作', collaboration: /合作/, audiences: [/地产|代理|房产中介/, /清洁/, /灭虫|除虫|虫害防治/, /搬运|搬屋|搬家/, /维修|修缮/, /防水/],
    incoming: /(?:欢迎|可以)[^。]*雅博[^。]*(?:联系方式|联系信息|转介)/,
    outgoing: /(?:雅博|我们)[^。]*(?:转介|介绍|推荐)[^。]*(?:伙伴|服务商|你的团队)/,
    choice: /(?:客户|客人)[\s\S]*?(?:选择|自行决定)/, consent: /同意/, independent: /独立[\s\S]*?报告|报告[\s\S]*?独立/ },
  { directory: 'en', label: 'Partnerships', collaboration: /collaborat|partner/i,
    audiences: [/agents?/i, /clean/i, /pest/i, /mov(?:er|ing|al)/i, /repair/i, /waterproof/i],
    incoming: /(?:client|customer)[^.]*inspection[^.]*pass on our contact details/i,
    outgoing: /(?:we|Rich Elegant)[^.]*(?:refer|introduc)[^.]*(?:partners?|providers?|your team)/i,
    choice: /(?:clients?|customers?)[\s\S]*?(?:choos|choice|decid|select)/i, consent: /consent|permission|agree/i,
    independent: /independent[\s\S]*?reports?|reports?[\s\S]*?independent/i },
];
const source = edition => fs.readFileSync(path.join(root, edition.directory, 'about.html'), 'utf8');
const attr = (raw, name) => raw.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find(value => value !== undefined);
const text = markup => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const anchors = markup => [...markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)];

for (const edition of editions) {
  const filename = path.join(edition.directory, 'about.html');
  test(`${filename}: About banner retains 01–03 and adds localized Partnerships as 04`, () => {
    const html = source(edition);
    const banner = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
      .find(([, attrs]) => (attr(attrs, 'class') || '').split(/\s+/).includes('page-banner'));
    assert.ok(banner, 'existing About banner remains');
    const index = [...banner[2].matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav\s*>/gi)]
      .find(([, attrs]) => (attr(attrs, 'class') || '').split(/\s+/).includes('fb-index'));
    assert.ok(index, 'chapter index is in the banner');
    const links = anchors(index[2]);
    assert.deepEqual(links.map(([, attrs]) => attr(attrs, 'href')), ['#company', '#coverage', '#contact', '#partnerships']);
    assert.deepEqual(links.map(([, , inner]) => text(inner.match(/<span\b[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '')), ['01', '02', '03', '04']);
    assert.equal(text(links[3][2].replace(/<span\b[^>]*>[\s\S]*?<\/span>/i, '')), edition.label);
  });

  test(`${filename}: unique Partnerships section explains reciprocal referrals and client safeguards`, () => {
    const html = source(edition);
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i);
    assert.ok(main, 'About main landmark remains');
    assert.equal([...html.matchAll(/<[a-z][a-z0-9:-]*\b([^>]*)>/gi)].filter(([, attrs]) => attr(attrs, 'id') === 'partnerships').length, 1, 'fragment ID is unique in the whole document');
    const sections = [...main[1].matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
      .filter(([, attrs]) => attr(attrs, 'id') === 'partnerships');
    assert.equal(sections.length, 1, 'fragment belongs to a real main-content section, not a dummy anchor');
    const section = sections[0][2];
    const headings = [...section.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi)];
    assert.deepEqual(headings.map(([, inner]) => text(inner)), [edition.label]);
    const copy = text(section);
    for (const audience of edition.audiences) assert.match(copy, audience, 'invitation names each intended partner audience');
    assert.match(copy, edition.incoming, 'partners can introduce clients to the inspection service');
    assert.match(copy, edition.outgoing, 'the inspection service can introduce clients to partners');
    assert.match(copy, edition.choice, 'clients retain choice');
    assert.match(copy, edition.consent, 'referrals require consent');
    assert.match(copy, edition.independent, 'inspection reports remain independent');
    assert.ok(main[1].includes('id="contact"'), 'existing contact section is retained');

    const whatsappLinks = anchors(section).filter(([, attrs]) => /^https:\/\/wa\.me\//.test(attr(attrs, 'href') || ''));
    assert.equal(whatsappLinks.length, 1, 'one dedicated WhatsApp collaboration action in the section');
    const [, attrs, label] = whatsappLinks[0];
    const url = new URL(attr(attrs, 'href').replace(/&amp;/g, '&'));
    assert.equal(url.origin, 'https://wa.me');
    assert.equal(url.pathname, '/85291843154');
    assert.equal(url.hash, '');
    assert.deepEqual([...url.searchParams.keys()], ['text'], 'dedicated action has just the collaboration prefill');
    const prefill = url.searchParams.get('text');
    assert.ok(prefill?.trim(), 'collaboration prefill is not empty');
    assert.match(prefill, edition.collaboration, 'prefill concerns collaboration, not a generic booking');
    assert.ok(text(label), 'WhatsApp action has visible link text');
    if (edition.directory === 'en') assert.doesNotMatch(prefill, /[\u3400-\u9fff]/, 'English collaboration prefill is localized');
    if (edition.directory === '') assert.doesNotMatch(prefill, /寻|们|转|验|产|洁|维/, 'Traditional prefill is not Simplified Chinese');
    if (edition.directory === 'zh-hans') assert.doesNotMatch(prefill, /尋|們|轉|驗|產|潔|維/, 'Simplified prefill is not Traditional Chinese');
  });
}

test('collaboration WhatsApp prefills are distinct across all three locales', () => {
  const messages = editions.map(edition => {
    const section = [...source(edition).matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
      .find(([, attrs]) => attr(attrs, 'id') === 'partnerships');
    assert.ok(section, `${edition.directory || 'Traditional'}: partnerships section exists`);
    const link = anchors(section[2]).find(([, attrs]) => /^https:\/\/wa\.me\//.test(attr(attrs, 'href') || ''));
    assert.ok(link, 'dedicated collaboration action exists');
    return new URL(attr(link[1], 'href').replace(/&amp;/g, '&')).searchParams.get('text');
  });
  assert.equal(new Set(messages).size, 3, 'each locale supplies its own collaboration message');
});
