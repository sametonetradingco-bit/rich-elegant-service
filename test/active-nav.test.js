const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../js/main.js'), 'utf8');
function navAt(prefix, pathAndHash) {
  const origin = 'https://navigation.test';
  const home = prefix + '/';
  const windowEvents = {}, documentEvents = {};
  const location = new URL(home + pathAndHash, origin);
  const links = [home, home + 'services.html', home + '#why-choose-us',
    home + 'about.html', home + 'partnerships.html', home + 'about.html#contact'].map((href, i) => {
    const a = new URL(href, origin);
    a.active = i === 0; a.current = a.active ? 'page' : null;
    a.classList = { toggle: (_, flag) => { a.active = flag; } };
    a.setAttribute = (_, value) => { a.current = value; };
    a.removeAttribute = () => { a.current = null; };
    return a;
  });
  const mainNav = { querySelectorAll: selector => selector === 'a:not(.nav-cta)' ? links.slice(0, -1) : links };
  const document = { documentElement: { lang: 'en', classList: { add() {} } },
    addEventListener: (name, cb) => { documentEvents[name] = cb; },
    querySelector: selector => selector === '.main-nav' ? mainNav : null,
    querySelectorAll: () => [], getElementById: () => null };
  const window = { location, addEventListener: (name, cb) => { windowEvents[name] = cb; } };
  vm.runInNewContext(script, { document, window, URL });
  documentEvents.DOMContentLoaded();
  function expect(i, state) {
    assert.deepEqual(links.map(a => [a.active, a.current]), links.map((_, n) => [i === n, i === n ? state : null]));
  }
  return { location, events: windowEvents, expect };
}
for (const prefix of ['', '/en', '/zh-hans']) {
  test(`Main navigation gives the benefits fragment its own single current marker in ${prefix || '/'}`, () => {
    const n = navAt(prefix, 'index.html'); n.expect(0, 'page');
    n.location.hash = 'why-choose-us'; n.events.hashchange(); n.expect(2, 'location');
    n.location.hash = ''; n.events.hashchange(); n.expect(0, 'page');
    n.location.hash = 'why-choose-us'; n.events.pageshow(); n.expect(2, 'location');
    navAt(prefix, '#why-choose-us').expect(2, 'location');
    navAt(prefix, 'services.html#supervision').expect(1, 'page');
  });
  test(`Main navigation gives Partnerships its own page marker without selecting the booking CTA in ${prefix || '/'}`, () => {
    navAt(prefix, 'partnerships.html').expect(4, 'page');
    const n = navAt(prefix, 'about.html'); n.expect(3, 'page');
    navAt(prefix, 'about.html#contact').expect(3, 'page');
    navAt(prefix, 'about.html#coverage').expect(3, 'page');
  });
}

function scrollNavAt(prefix, pathAndHash = 'index.html') {
  const origin = 'https://navigation.test';
  const home = prefix + '/';
  const hrefs = [home, home + 'services.html', home + '#why-choose-us', home + 'pricing.html',
    home + 'process.html', home + 'articles.html', home + 'faq.html', home + 'about.html',
    home + 'partnerships.html', home + 'about.html#contact'];
  const links = hrefs.map((href, i) => {
    const a = new URL(href, origin);
    a.active = i === 0; a.current = a.active ? 'page' : null;
    a.classList = { toggle: (_, flag) => { a.active = flag; } };
    a.setAttribute = (_, value) => { a.current = value; };
    a.removeAttribute = () => { a.current = null; };
    return a;
  });
  const location = new URL(home + pathAndHash, origin);
  const windowEvents = {}, documentEvents = {};
  const window = { location, innerHeight: 800, scrollY: 0,
    addEventListener: (name, cb) => { (windowEvents[name] ||= []).push(cb); },
    requestAnimationFrame: cb => cb(), setTimeout: cb => cb() };
  const at = docTop => ({ getBoundingClientRect: () => ({ top: docTop - window.scrollY, bottom: docTop + 320 - window.scrollY }) });
  const sections = {
    '.fb-hero': at(0), '#home-services': at(1000), '#inspection-scope': at(1400),
    '.fb-why': at(1900), '#home-pricing': at(2600), '#home-process': at(3300),
    '#home-articles': at(4000), '#faq': at(4700), '#home-about': at(6200),
    '#client-cases': at(6900), '#home-partnerships': at(7600)
  };
  const faqItems = [at(3810), at(4100), at(4430), at(4800)];
  const header = { classList: { add() {}, remove() {} }, getBoundingClientRect: () => ({ bottom: 76 }) };
  const mainNav = { querySelectorAll: selector => selector === 'a:not(.nav-cta)' ? links.slice(0, -1) : links };
  const language = prefix === '/en' ? 'en' : prefix === '/zh-hans' ? 'zh-hans' : 'zh-Hant-HK';
  const document = {
    documentElement: { lang: language, classList: { add() {} } },
    addEventListener: (name, cb) => { documentEvents[name] = cb; },
    querySelector: selector => selector === '.main-nav' ? mainNav : selector === '.site-header' ? header : sections[selector] || null,
    querySelectorAll: selector => selector === '#faq .home-faq-item' ? faqItems : [],
    getElementById: () => null
  };
  vm.runInNewContext(script, { document, window, URL });
  documentEvents.DOMContentLoaded();
  function expect(i, state) {
    assert.deepEqual(links.slice(0, -1).map(a => [a.active, a.current]),
      links.slice(0, -1).map((_, n) => [i === n, i === n ? state : null]));
  }
  function scrollTo(y) {
    window.scrollY = y;
    (windowEvents.scroll || []).forEach(cb => cb());
  }
  return { location, expect, scrollTo };
}

for (const prefix of ['', '/en', '/zh-hans']) {
  test(`Homepage scroll spy follows matching sections without changing the URL in ${prefix || '/'}`, () => {
    const n = scrollNavAt(prefix); n.expect(0, 'page');
    n.scrollTo(850); n.expect(1, 'location');
    n.scrollTo(1300); n.expect(1, 'location');
    n.scrollTo(1750); n.expect(2, 'location');
    n.scrollTo(2450); n.expect(3, 'location');
    n.scrollTo(3150); n.expect(4, 'location');
    n.scrollTo(3850); n.expect(5, 'location');
    n.scrollTo(4550); n.expect(6, 'location');
    n.scrollTo(6010); n.expect(7, 'location');
    n.scrollTo(6710); n.expect(7, 'location');
    n.scrollTo(7410); n.expect(8, 'location');
    assert.equal(n.location.hash, '');
  });
  test(`Homepage scroll spy does not replace page-based selection on other routes in ${prefix || '/'}`, () => {
    const n = scrollNavAt(prefix, 'services.html'); n.expect(1, 'page');
    n.scrollTo(6000); n.expect(1, 'page');
  });
}
