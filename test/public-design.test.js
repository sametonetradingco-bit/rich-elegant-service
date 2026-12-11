const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const editions = [
  { code: 'zh-Hant', directory: '', prefix: '', label: '繁體中文', native: /繁體/ },
  { code: 'en', directory: 'en', prefix: '/en', label: 'English', native: /English/ },
  { code: 'zh-Hans', directory: 'zh-hans', prefix: '/zh-hans', label: '简体中文', native: /简体/ },
];
const pages = ['index', 'services', 'about', 'partnerships', 'pricing', 'faq', 'process', 'articles', 'not-found'];
const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

// A small source-HTML tree keeps containment assertions independent of indentation,
// attribute order, quote style and nested div/span elements. Script/style bodies
// and comments are deliberately not interpreted as public markup.
function parse(html) {
  const document = { tag: '#document', children: [], parent: null };
  const stack = [document];
  const tokens = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][a-z0-9:-]*\b(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</gi;
  let match;
  while ((match = tokens.exec(html))) {
    const raw = match[0];
    if (raw.startsWith('<!')) continue;
    const closing = raw.match(/^<\/([a-z][a-z0-9:-]*)/i);
    if (closing) {
      const tag = closing[1].toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) { stack.length = i; break; }
      }
      continue;
    }
    const opening = raw.match(/^<([a-z][a-z0-9:-]*)\b/i);
    if (!opening) {
      stack[stack.length - 1].children.push({ tag: '#text', text: raw });
      continue;
    }
    const tag = opening[1].toLowerCase();
    const attrs = Object.create(null);
    const attributeSource = raw.slice(opening[0].length).replace(/\/?\s*>$/, '');
    for (const attr of attributeSource.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[attr[1].toLowerCase()] = attr[2] ?? attr[3] ?? attr[4] ?? '';
    }
    const parent = stack[stack.length - 1];
    const node = { tag, attrs, children: [], parent, offset: match.index };
    parent.children.push(node);
    if (tag === 'script' || tag === 'style') {
      const close = new RegExp(`<\\/${tag}\\s*>`, 'gi');
      close.lastIndex = tokens.lastIndex;
      const end = close.exec(html);
      if (end) tokens.lastIndex = close.lastIndex;
    } else if (!voidTags.has(tag) && !/\/\s*>$/.test(raw)) {
      stack.push(node);
    }
  }
  return document;
}

function find(node, predicate) {
  return node.children.flatMap(child => [
    ...(predicate(child) ? [child] : []),
    ...(child.children ? find(child, predicate) : []),
  ]);
}
const hasClass = (node, name) => (node.attrs?.class || '').split(/\s+/).includes(name);
const byClass = (node, name) => find(node, child => hasClass(child, name));
const byTag = (node, tag) => find(node, child => child.tag === tag);
function one(nodes, message) {
  assert.equal(nodes.length, 1, message);
  return nodes[0];
}
const text = node => node.tag === '#text' ? node.text : node.children.map(text).join('');
const normalizedText = node => text(node).replace(/\s+/g, ' ').trim();
const destination = (edition, page) => edition.prefix + (page === 'index' || page === 'not-found' ? '/' : `/${page}.html`);
const benefitsLabels = { 'zh-Hant': '服務優勢', en: 'Why choose us', 'zh-Hans': '服务优势' };
const partnershipsLabels = { 'zh-Hant': '尋求合作', en: 'Partnerships', 'zh-Hans': '寻求合作' };
const benefitsHeadings = {
  'zh-Hant': '點解揀雅博獨立驗樓師？',
  en: 'Why choose our independent home inspectors?',
  'zh-Hans': '为什么选择雅博的独立验房师？',
};
function contains(parent, child) {
  for (let node = child.parent; node; node = node.parent) if (node === parent) return true;
  return false;
}

for (const edition of editions) for (const page of pages) {
  const filename = path.join(edition.directory, `${page}.html`);
  const document = parse(fs.readFileSync(path.join(root, filename), 'utf8'));

  if (page !== 'not-found') test(`${filename}: localized benefits link immediately follows Services in the standard header`, () => {
    const header = one(byClass(document, 'site-header'), 'one standard header');
    const nav = one(byClass(header, 'main-nav'), 'one main navigation');
    const links = byTag(nav, 'a');
    const home = destination(edition, 'index');
    const current = new URL(destination(edition, page), 'https://navigation.test');
    const urls = links.map(link => new URL(link.attrs.href, current));
    assert.deepEqual(urls.map(url => url.pathname + url.hash), [
      home, destination(edition, 'services'), home + '#why-choose-us',
      ...['pricing', 'process', 'articles', 'faq', 'about'].map(name => destination(edition, name)),
      destination(edition, 'partnerships'),
      destination(edition, 'about') + '#contact',
    ], 'all ten navigation destinations preserve the existing order, with partnerships between About and booking');
    const benefits = one(links.filter(link => normalizedText(link).replace(/\s*GOOD$/, '') === benefitsLabels[edition.code]), 'one localized benefits link');
    assert.equal(links.indexOf(benefits), 2, 'benefits is immediately after Services');
    assert.equal(urls[2].origin, current.origin, 'benefits stays on this site');
    assert.equal(urls[2].search, '', 'benefits has no stray query parameters');
    assert.equal(benefits.attrs.onclick, undefined, 'benefits is a native navigable link');
    if (page !== 'index') assert.ok(!benefits.attrs.href.startsWith('#'), 'inner pages navigate back to the localized homepage');
    const partnerships = one(links.filter(link => normalizedText(link) === partnershipsLabels[edition.code]), 'one localized partnerships link');
    assert.equal(links.indexOf(partnerships), 8, 'partnerships immediately follows the separate About page link');
    assert.equal(partnerships.attrs.href, edition.prefix ? `${edition.prefix}/partnerships.html` : 'partnerships.html', 'literal canonical locale href, including on the partnerships page itself');
    assert.equal(urls[8].origin, current.origin, 'partnerships stays on this site');
    assert.equal(urls[8].search, '', 'partnerships has no query parameters');
    assert.equal(partnerships.attrs.onclick, undefined, 'partnerships is a native link');
    assert.ok(!hasClass(partnerships, 'nav-cta'), 'partnerships is a page link, not the booking action');
    assert.ok(hasClass(links[9], 'nav-cta'), 'booking remains the final contact action');
  });

  if (page === 'index') test(`${filename}: unique benefits anchor targets the existing localized H2 or its section`, () => {
    const main = one(byTag(document, 'main'), 'one main landmark');
    const heading = one(byTag(main, 'h2').filter(node => normalizedText(node) === benefitsHeadings[edition.code]), 'existing benefits heading is retained exactly once');
    const target = one(find(document, node => node.attrs?.id === 'why-choose-us'), 'exactly one benefits fragment target in the entire document');
    assert.ok(target === heading || (target.tag === 'section' && contains(target, heading)), 'anchor belongs to the correct existing H2 or its containing section, never a new dummy element');
    assert.ok(contains(main, target), 'fragment target is in the homepage main content');
  });

  test(`${filename}: one native, accessible language picker with static reciprocal links`, () => {
    const picker = one(byClass(document, 'language-picker'), 'exactly one public language picker');
    assert.equal(picker.tag, 'details', 'native disclosure works without JavaScript');
    const summary = one(byTag(picker, 'summary'), 'one summary');
    assert.equal(summary.parent, picker, 'summary is a direct details child');
    assert.equal(picker.children.find(child => child.tag !== '#text'), summary, 'summary is the first element');
    assert.ok(summary.attrs['aria-label']?.trim(), 'summary has a nonempty accessible label');
    const globe = one(byClass(picker, 'language-globe'), 'one globe icon');
    assert.equal(globe.tag, 'svg');
    assert.ok(contains(summary, globe), 'globe is in the summary');
    const current = one(byClass(picker, 'language-current'), 'one current-language label');
    assert.equal(current.tag, 'span');
    assert.ok(contains(summary, current), 'current-language label is in the summary');
    assert.equal(normalizedText(current), edition.label, 'current label is localized');

    const nav = one(byClass(document, 'language-switch'), 'exactly one language link group');
    assert.equal(nav.tag, 'nav');
    assert.equal(nav.parent, picker, 'link group is a direct details child, not in summary');
    assert.ok(nav.offset > summary.offset, 'link group follows summary');
    assert.ok(nav.attrs['aria-label']?.trim(), 'language navigation has an accessible label');
    const links = byTag(nav, 'a');
    assert.equal(links.length, 3, 'three native links are present in source HTML');
    assert.equal(byTag(picker, 'a').length, 3, 'no additional language anchors outside the group');
    for (const target of editions) {
      const link = one(links.filter(node => node.attrs.hreflang === target.code), `one original ${target.code} hreflang`);
      assert.equal(link.attrs.lang, target.code, 'native link text declares its language');
      assert.equal(link.attrs.href, destination(target, page), 'literal same-page destination (404 switches to language home)');
      assert.match(normalizedText(link), target.native, 'language name is written natively');
      assert.equal(link.attrs.onclick, undefined, 'link does not depend on an inline JavaScript handler');
      if (target.code === edition.code) assert.equal(link.attrs['aria-current'], 'true');
      else assert.ok(!Object.hasOwn(link.attrs, 'aria-current') || link.attrs['aria-current'] === 'false', 'other languages are not current');
    }
    assert.equal(links.filter(link => link.attrs['aria-current'] === 'true').length, 1, 'exactly one current language');
  });

  test(`${filename}: picker belongs to the public header or pre-main 404 utility, never the mobile menu`, () => {
    const picker = one(byClass(document, 'language-picker'), 'one picker');
    const main = one(byTag(document, 'main'), 'one main landmark');
    if (page === 'not-found') {
      assert.equal(byClass(document, 'site-header').length, 0, '404 remains a utility page');
      const utility = one(byClass(document, 'language-utility'), 'one 404 language utility');
      assert.ok(contains(utility, picker), '404 utility contains the picker');
      assert.ok(!contains(main, utility), '404 utility is outside main');
      assert.ok(utility.offset < main.offset && picker.offset < main.offset, 'utility and picker precede main');
      assert.ok(byTag(main, 'a').some(link => link.attrs.href === destination(edition, 'index')), '404 offers its own language home');
      assert.equal(byClass(document, 'main-nav').length, 0, '404 utility does not gain a standard main navigation');
      assert.equal(byTag(document, 'a').filter(link => (link.attrs.href || '').includes('#partnerships')).length, 0, '404 utility does not gain a partnerships link');
    } else {
      const header = one(byClass(document, 'site-header'), 'one public header');
      assert.equal(header.tag, 'header');
      const inner = one(byClass(header, 'header-inner'), 'one header-inner');
      const toggle = one(byClass(header, 'menu-toggle'), 'one mobile menu toggle');
      const mainNav = one(byClass(header, 'main-nav'), 'one primary navigation');
      assert.equal(picker.parent, inner, 'picker is a direct header-inner child');
      assert.equal(toggle.parent, inner, 'toggle shares the header-inner');
      assert.ok(picker.offset > toggle.offset, 'picker comes after the menu toggle');
      assert.ok(!contains(mainNav, picker), 'picker is outside primary/mobile navigation');
      const controlledId = toggle.attrs['aria-controls'];
      if (controlledId) {
        const controlled = one(find(document, node => node.attrs?.id === controlledId), 'menu toggle has one controlled element');
        assert.ok(!contains(controlled, picker), 'picker is outside the toggled mobile menu');
      }
      assert.ok(header.offset < main.offset, 'public header precedes main');
      assert.equal(byClass(document, 'language-utility').length, 0, 'normal pages do not duplicate the 404 utility');
    }
  });

  test(`${filename}: shared public design assets occur exactly once with unified versions`, () => {
    const head = one(byTag(document, 'head'), 'one head');
    const styles = byTag(document, 'link');
    for (const [basename, href] of [
      ['brand-system-v1.css', '/css/brand-system-v1.css'],
      ['languages.css', '/css/languages.css?v=unified-v1'],
    ]) {
      const link = one(styles.filter(node => (node.attrs.href || '').split(/[?#]/)[0].split('/').pop() === basename), `exactly one ${basename}, without a stale duplicate`);
      assert.equal(link.attrs.href, href, 'shared absolute asset URL and version');
      assert.ok((link.attrs.rel || '').split(/\s+/).includes('stylesheet'));
      assert.ok(contains(head, link), 'public stylesheet is in head');
    }
    const script = one(byTag(document, 'script').filter(node => (node.attrs.src || '').split(/[?#]/)[0].split('/').pop() === 'language-picker-v1.js'), 'one picker enhancement script');
    assert.equal(script.attrs.src, '/js/language-picker-v1.js');
    assert.ok(Object.hasOwn(script.attrs, 'defer'), 'picker enhancement is deferred');
  });
}

function adminTemplates(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? adminTemplates(filename) : entry.isFile() && entry.name.endsWith('.html') ? [filename] : [];
  });
}

test('admin templates do not load or render the new public design components', () => {
  const templates = adminTemplates(path.join(root, 'admin'));
  assert.ok(templates.length > 0, 'admin template coverage is not empty');
  for (const filename of templates) {
    const document = parse(fs.readFileSync(filename, 'utf8'));
    for (const name of ['site-header', 'language-picker', 'language-switch', 'language-utility', 'language-globe', 'language-current']) {
      assert.equal(byClass(document, name).length, 0, `${path.relative(root, filename)} excludes ${name}`);
    }
    for (const node of [...byTag(document, 'link'), ...byTag(document, 'script')]) {
      assert.doesNotMatch(node.attrs.href || node.attrs.src || '', /(?:^|\/)(?:brand-system-v1\.css|languages\.css|language-picker-v1\.js)(?:[?#]|$)/, `${path.relative(root, filename)} excludes public-only assets`);
    }
  }
});
