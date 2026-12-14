const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const editions = [
  { directory: '', label: '尋求合作', sectionHeading: '合作對象及安排', faqHeading: '合作常見問題', learningQuestion: '我想學驗樓，可以搵雅博嗎？', serviceAudience: /服務對象包括個人、團體、企業、政府、學校等。/, collaboration: /合作/, audiences: [/地產|代理/, /清潔/, /滅蟲|除蟲/, /搬運|搬屋|搬家/, /消防工程/, /室內設計/, /家居保險/],
    incoming: /(?:歡迎|可以)[^。]*雅博[^。]*(?:聯絡方法|聯絡資料|轉介)/,
    outgoing: /(?:雅博|我們|我哋)[^。]*(?:轉介|介紹|推薦)[^。]*(?:夥伴|服務商|你嘅服務)/,
    choice: /(?:客戶|客人)[^。]*(?:選擇|自行決定|自己決定)/, consent: /同意/, independent: /獨立[^。]*報告|報告[^。]*獨立/,
    learning: /學|了解|認識|入行/, inspection: /驗樓|驗房|檢驗/, referral: /轉介|介紹|推薦/ },
  { directory: 'zh-hans', label: '寻求合作', sectionHeading: '合作对象及安排', faqHeading: '合作常见问题', learningQuestion: '我想学习验房，可以联系雅博吗？', serviceAudience: /服务对象包括个人、团体、企业、政府、学校等。/, collaboration: /合作/, audiences: [/地产|代理|房产中介/, /清洁/, /灭虫|除虫|虫害防治/, /搬运|搬屋|搬家/, /消防工程/, /室内设计/, /家居保险/],
    incoming: /(?:欢迎|可以)[^。]*雅博[^。]*(?:联系方式|联系信息|转介)/,
    outgoing: /(?:雅博|我们)[^。]*(?:转介|介绍|推荐)[^。]*(?:伙伴|服务商|你的团队)/,
    choice: /(?:客户|客人)[\s\S]*?(?:选择|自行决定)/, consent: /同意/, independent: /独立[\s\S]*?报告|报告[\s\S]*?独立/,
    learning: /学|了解|认识|入行/, inspection: /验楼|验房|检验/, referral: /转介|介绍|推荐/ },
  { directory: 'en', label: 'Partnerships', sectionHeading: 'Who we work with and how', faqHeading: 'Partnership FAQs', learningQuestion: 'I’d like to learn home inspection. Can I contact Rich Elegant Service Co.?', serviceAudience: /Our services are for individuals, groups, businesses, government bodies, schools and more\./, collaboration: /collaborat|partner/i,
    audiences: [/agents?/i, /clean/i, /pest/i, /mov(?:er|ing|al)/i, /fire(?:-services|-safety)?/i, /interior\s+design/i, /home\s+insur/i],
    incoming: /(?:client|customer)[^.]*inspection[^.]*pass on our contact details/i,
    outgoing: /(?:we|Rich Elegant)[^.]*(?:refer|introduc)[^.]*(?:partners?|providers?|your team)/i,
    choice: /(?:clients?|customers?)[\s\S]*?(?:choos|choice|decid|select)/i, consent: /consent|permission|agree/i,
    independent: /independent[\s\S]*?reports?|reports?[\s\S]*?independent/i,
    learning: /learn|train|enter(?:ing)?\s+(?:the\s+)?(?:trade|profession|industry)|becom(?:e|ing)\s+(?:an?\s+)?(?:home\s+)?inspector/i,
    inspection: /inspect/i, referral: /refer|introduc|recommend/i },
];
const source = edition => fs.readFileSync(path.join(root, edition.directory, 'partnerships.html'), 'utf8');
const aboutSource = edition => fs.readFileSync(path.join(root, edition.directory, 'about.html'), 'utf8');
const attr = (raw, name) => raw.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find(value => value !== undefined);
const hasAttr = (raw, name) => new RegExp(`(?:^|\\s)${name}(?=\\s|=|$)`, 'i').test(raw);
const text = markup => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const anchors = markup => [...markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)];
const whatsappLinks = markup => anchors(markup).filter(([, attrs]) => /^https:\/\/wa\.me\//i.test(attr(attrs, 'href') || ''));

// Match balanced tags so nested layout divs do not truncate the FAQ or hide misplaced CTAs.
const elementById = (markup, tag, id) => {
  const tokens = [...markup.matchAll(new RegExp(`<(/?)${tag}\\b([^>]*)>`, 'gi'))];
  const start = tokens.findIndex(([, closing, attrs]) => !closing && attr(attrs, 'id') === id);
  assert.notEqual(start, -1, `${id} belongs to a native ${tag} element`);
  let depth = 0;
  for (let index = start; index < tokens.length; index += 1) {
    depth += tokens[index][1] ? -1 : 1;
    if (depth === 0) {
      const opening = tokens[start];
      const closing = tokens[index];
      return { attrs: opening[2], index: opening.index,
        inner: markup.slice(opening.index + opening[0].length, closing.index) };
    }
  }
  assert.fail(`${id} has a closing ${tag} tag`);
};
const partnerships = edition => elementById(source(edition), 'section', 'partnerships').inner;
const faqIn = section => elementById(section, 'div', 'partnership-faq');
const localized = (copy, edition, role) => {
  if (edition.directory === 'en') assert.doesNotMatch(copy, /[\u3400-\u9fff]/, `English ${role} is localized`);
  if (edition.directory === '') assert.doesNotMatch(copy, /寻|们|转|验|产|洁|维|学|欢|联|识/, `Traditional ${role} is not Simplified Chinese`);
  if (edition.directory === 'zh-hans') assert.doesNotMatch(copy, /尋|們|轉|驗|產|潔|維|學|歡|聯|識/, `Simplified ${role} is not Traditional Chinese`);
};
const whatsappMessage = (link, edition, role) => {
  assert.ok(link, `${role} WhatsApp action exists`);
  const [, attrs, label] = link;
  const url = new URL(attr(attrs, 'href').replace(/&amp;/g, '&'));
  assert.equal(url.origin, 'https://wa.me', `${role} uses the WhatsApp host`);
  assert.equal(url.pathname, '/85291843154', `${role} uses the existing Hong Kong phone number`);
  assert.equal(url.hash, '', `${role} has no fragment`);
  assert.deepEqual([...url.searchParams.keys()], ['text'], `${role} action has just its own prefill`);
  const prefill = url.searchParams.get('text');
  assert.ok(prefill?.trim(), `${role} prefill is not empty`);
  assert.ok(text(label), `${role} WhatsApp action has visible link text`);
  localized(prefill, edition, `${role} prefill`);
  localized(text(label), edition, `${role} link text`);
  return prefill;
};

for (const edition of editions) {
  const filename = path.join(edition.directory, 'partnerships.html');
  test(`${filename}: dedicated partnerships page has its own localized title`, () => {
    const html = source(edition);
    const banner = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section\s*>/gi)]
      .find(([, attrs]) => (attr(attrs, 'class') || '').split(/\s+/).includes('page-banner'));
    assert.ok(banner, 'partnerships banner remains');
    const h1 = banner[2].match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    assert.ok(h1, 'partnerships page heading remains');
    assert.equal(text(h1[1]), edition.label, 'partnerships page heading is localized');
    assert.doesNotMatch(banner[2], /class=["'][^"']*\bfb-index\b/i, 'numbered chapter links are removed');
  });

  test(`${filename}: unique Partnerships section preserves reciprocal referrals and safeguards before the FAQ`, () => {
    const html = source(edition);
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i);
    assert.ok(main, 'partnerships main landmark remains');
    assert.equal([...html.matchAll(/<[a-z][a-z0-9:-]*\b([^>]*)>/gi)].filter(([, attrs]) => attr(attrs, 'id') === 'partnerships').length, 1, 'fragment ID is unique in the whole document');
    const section = elementById(main[1], 'section', 'partnerships').inner;
    assert.doesNotMatch(section, /<\/?section\b/i, 'partnerships contains no nested section tags');
    const headings = [...section.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi)];
    assert.deepEqual(headings.map(([, inner]) => text(inner)), [edition.sectionHeading], 'partnerships section has one descriptive H2 before the FAQ');
    const faq = faqIn(section);
    const original = section.slice(0, faq.index);
    const copy = text(original);
    for (const audience of edition.audiences) assert.match(copy, audience, 'original invitation names each intended partner audience before the FAQ');
    assert.match(copy, edition.incoming, 'partners can introduce clients to the inspection service before the FAQ');
    assert.match(copy, edition.outgoing, 'the inspection service can introduce clients to partners before the FAQ');
    assert.match(copy, edition.choice, 'original copy retains client choice');
    assert.match(copy, edition.consent, 'original copy retains consent for referrals');
    assert.match(copy, edition.independent, 'original copy retains independent inspection reports');

    const links = whatsappLinks(section);
    assert.equal(links.length, 2, 'section has separate referral and learning WhatsApp actions');
    const originalLinks = whatsappLinks(original);
    assert.equal(originalLinks.length, 1, 'original referral CTA stays before the new FAQ');
    assert.equal(links[0][0], originalLinks[0][0], 'the first section-wide WhatsApp action is still the original referral CTA');
    const referral = whatsappMessage(links[0], edition, 'referral');
    assert.match(referral, edition.collaboration, 'original prefill concerns collaboration, not a generic booking');
    assert.match(referral, edition.referral, 'original prefill retains its referral role');
    assert.match(text(links[0][2]), edition.collaboration, 'original CTA still visibly offers collaboration');
    const learningLinks = whatsappLinks(faq.inner);
    assert.equal(learningLinks.length, 1, 'the new FAQ supplies only the learning action');
    assert.equal(links[1][0], learningLinks[0][0], 'the second section-wide WhatsApp action is the FAQ learning CTA');
    const learning = whatsappMessage(links[1], edition, 'learning');
    assert.match(learning, edition.learning, 'learning prefill expresses interest in learning or entering the trade');
    assert.match(learning, edition.inspection, 'learning prefill concerns inspection');
    assert.notEqual(learning, referral, 'learning and referral actions have distinct prefilled messages');
  });

  test(`${filename}: FAQ has a localized H3 and two native questions, with only the first answer initially open`, () => {
    const html = source(edition);
    assert.equal([...html.matchAll(/<[a-z][a-z0-9:-]*\b([^>]*)>/gi)].filter(([, attrs]) => attr(attrs, 'id') === 'partnership-faq').length, 1, 'FAQ fragment ID is unique in the whole document');
    const faq = faqIn(partnerships(edition));
    const headings = [...faq.inner.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi)];
    assert.equal(headings.length, 1, 'FAQ adds one H3 instead of replacing the section H2');
    assert.ok(text(headings[0][1]), 'FAQ heading has visible text');
    localized(text(headings[0][1]), edition, 'FAQ heading');
    assert.equal(text(headings[0][1]), edition.faqHeading, 'FAQ heading uses the requested localized wording');
    const items = [...faq.inner.matchAll(/<details\b([^>]*)>([\s\S]*?)<\/details\s*>/gi)];
    assert.equal(items.length, 2, 'FAQ contains exactly two native details elements');
    assert.equal([...faq.inner.matchAll(/<details\b/gi)].length, 2, 'FAQ questions are not nested details');
    assert.ok(headings[0].index < items[0].index, 'FAQ heading precedes its questions');
    items.forEach(([, attrs, inner], index) => {
      assert.equal(hasAttr(attrs, 'open'), index === 0, `question ${index + 1} has the intended initial disclosure state`);
      assert.doesNotMatch(inner, /<details\b/i, 'questions are not nested');
      const summaries = [...inner.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary\s*>/gi)];
      assert.equal(summaries.length, 1, `question ${index + 1} has one native summary`);
      assert.match(inner, /^\s*<summary\b/i, 'summary is the first child of each details element');
      assert.ok(text(summaries[0][1]), 'question summary has visible text');
      const answers = [...inner.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)];
      assert.ok(answers.length >= 1, `question ${index + 1} has an answer paragraph`);
      for (const answer of answers) {
        assert.ok(answer.index > summaries[0].index + summaries[0][0].length - 1, 'answer paragraphs follow the summary');
        assert.ok(text(answer[1]), 'answer paragraphs are not empty');
      }
      localized(text(inner), edition, `FAQ question ${index + 1}`);
      if (index === 0) {
        assert.equal(text(summaries[0][1]), edition.learningQuestion, 'first question uses the approved wording');
        const answer = answers.map(([, paragraph]) => paragraph).join(' ');
        assert.match(text(answer), edition.learning, 'first answer invites readers interested in learning');
        assert.match(text(answer), edition.inspection, 'first answer discusses inspection');
        const links = whatsappLinks(answer);
        assert.equal(links.length, 1, 'learning WhatsApp link is inside an answer paragraph of the first item');
        assert.equal(whatsappLinks(inner).length, 1, 'learning link is not duplicated in the first summary or elsewhere in the first item');
        assert.match(text(links[0][2]), edition.learning, 'learning CTA visibly distinguishes itself from referral collaboration');
        whatsappMessage(links[0], edition, 'first-answer learning');
      } else {
        assert.equal(whatsappLinks(inner).length, 0, 'later answers do not duplicate or relocate the learning CTA');
      }
    });
  });

  test(`${filename}: partnership content is absent from About and linked as a separate page`, () => {
    const about = aboutSource(edition);
    assert.doesNotMatch(about, /<section\b(?=[^>]*\bid=["']partnerships["'])/i, 'About has no embedded partnership section');
    assert.doesNotMatch(about, /id=["']partnership-faq["']/, 'About has no embedded partnership FAQ');
    assert.match(about, /href=["'][^"']*partnerships\.html["']/, 'main navigation leads to the standalone partnerships page');
  });

  test(`${filename}: updated partners appear in metadata and both entry points`, () => {
    const html = source(edition);
    const description = [...html.matchAll(/<meta\b[^>]*>/gi)].find(([tag]) => attr(tag, 'name') === 'description');
    assert.ok(description, 'localized meta description exists');
    for (const audience of edition.audiences.slice(-3)) assert.match(attr(description[0], 'content') || '', audience, 'meta description includes each new partner audience');
    const homepagePath = path.join(root, edition.directory, 'index.html');
    const homepage = fs.readFileSync(homepagePath, 'utf8');
    const homeSection = elementById(homepage, 'section', 'home-partnerships').inner;
    for (const audience of edition.audiences) {
      assert.match(text(homeSection), audience, 'homepage includes each partner audience');
      assert.match(text(html), audience, 'standalone page includes each partner audience');
    }
  });

  test(`${filename}: About identifies the requested service audiences`, () => {
    const about = text(aboutSource(edition));
    assert.match(about, edition.serviceAudience, 'About page lists individuals, organizations and institutions');
    const homepage = fs.readFileSync(path.join(root, edition.directory, 'index.html'), 'utf8');
    const homeAbout = elementById(homepage, 'section', 'home-about').inner;
    assert.match(text(homeAbout), edition.serviceAudience, 'homepage About section uses the same audience sentence');
  });
}

for (const role of ['referral', 'learning']) {
  test(`${role} WhatsApp prefills are distinct across all three locales`, () => {
    const messages = editions.map(edition => {
      const section = partnerships(edition);
      const faq = faqIn(section);
      const links = whatsappLinks(role === 'referral' ? section.slice(0, faq.index) : faq.inner);
      assert.equal(links.length, 1, `${edition.directory || 'Traditional'}: dedicated ${role} action exists`);
      return whatsappMessage(links[0], edition, role);
    });
    assert.equal(new Set(messages).size, 3, `each locale supplies its own ${role} message`);
  });
}
