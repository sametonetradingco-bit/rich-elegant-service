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
    home + 'about.html', home + 'about.html#partnerships', home + 'about.html#contact'].map((href, i) => {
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
  test(`Main navigation gives Partnerships its own current marker without selecting the booking CTA in ${prefix || '/'}`, () => {
    const n = navAt(prefix, 'about.html'); n.expect(3, 'page');
    n.location.hash = 'partnerships'; n.events.hashchange(); n.expect(4, 'location');
    n.location.hash = 'contact'; n.events.hashchange(); n.expect(3, 'page');
    n.location.hash = 'partnerships'; n.events.pageshow(); n.expect(4, 'location');
    n.location.hash = ''; n.events.hashchange(); n.expect(3, 'page');
    navAt(prefix, 'about.html#partnerships').expect(4, 'location');
    navAt(prefix, 'about.html#contact').expect(3, 'page');
    navAt(prefix, 'about.html#coverage').expect(3, 'page');
  });
}
