const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Run the actual initializer against controlled geometry and browser observers.
// Browser tap/line-height coverage lives in innerqa/mobile-action-clearance.cjs.
function harness({ compact = true, intersection = true } = {}) {
  const events = {}, windowEvents = {}, frames = [], styles = new Set();
  let geometryReads = 0;
  const float = {
    classList: { toggle: (name, on) => on ? styles.add(name) : styles.delete(name) },
    contains: () => false,
    getBoundingClientRect: () => ({ left: 256, right: 304, top: 504, bottom: 552 })
  };
  const controls = [];
  const media = { matches: compact, addEventListener: (_, callback) => { media.change = callback; } };
  let io, mutation, resize;
  const document = {
    documentElement: { classList: { add() {} } }, body: {},
    querySelector: () => float,
    querySelectorAll: selector => selector === 'main, .site-header, .site-footer' ? [] : controls,
    addEventListener: (name, callback) => { events[name] = callback; }
  };
  const window = {
    matchMedia: () => media,
    requestAnimationFrame: callback => { frames.push(callback); return frames.length; },
    addEventListener: (name, callback) => { windowEvents[name] = callback; },
    getComputedStyle: el => ({ visibility: el.visibility || 'visible' }),
    MutationObserver: class { constructor(callback) { mutation = callback; } observe() {} },
    ResizeObserver: class { constructor(callback) { resize = callback; } observe() {} }
  };
  if (intersection) window.IntersectionObserver = class {
    constructor(callback) { io = callback; } observe() {} disconnect() {}
  };
  const context = vm.createContext({ document, window, Set, performance: { now: () => 1000 } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/main.js'), 'utf8'), context);
  function control(rect = { left: 260, right: 310, top: 500, bottom: 548, width: 50, height: 48 }) {
    const el = { isConnected: true, disabled: false, rect,
      matches: selector => selector === 'a.fb-banner-link' && el.heroPhoto === true,
      getClientRects: () => el.hidden ? [] : [el.rect],
      getBoundingClientRect: () => { geometryReads++; return el.rect; }
    };
    controls.push(el); return el;
  }
  function flush() { const pending = frames.splice(0); pending.forEach(callback => callback()); }
  return { control, start: () => context.setupMobileActionClearance(), flush, events, windowEvents,
    styles, media, controls, get reads() { return geometryReads; },
    io: entries => io(entries), mutation: records => mutation(records), resize: () => resize(),
    floating: float, pending: () => frames.length
  };
}

test('actual collision yields; measurable hidden footprint does not oscillate; clearing restores float', () => {
  const h = harness(), action = h.control(); h.start(); h.flush();
  assert.ok(h.styles.has('is-yielding'));
  h.windowEvents.scroll(); h.flush(); assert.ok(h.styles.has('is-yielding'));
  action.rect.top = 300; action.rect.bottom = 348;
  h.windowEvents.scroll(); h.flush(); assert.ok(!h.styles.has('is-yielding'));
  assert.equal(h.pending(), 0, 'no steady-state polling');
});

test('full-bleed photo and floating booking shortcut coexist; a separate overlapping action still wins', () => {
  const h = harness(), photo = h.control(); photo.heroPhoto = true;
  h.start(); h.flush(); assert.ok(!h.styles.has('is-yielding'));
  h.control(); h.mutation([{ type: 'childList', target: {} }]); h.flush();
  assert.ok(h.styles.has('is-yielding'));
});

test('scroll bursts coalesce; observer ledger excludes offscreen controls', () => {
  const h = harness(), offscreen = h.control(); h.start(); h.flush();
  h.io([{ target: offscreen, isIntersecting: false }]); h.flush();
  const reads = h.reads;
  for (let i = 0; i < 20; i++) h.windowEvents.scroll();
  assert.equal(h.pending(), 1); h.flush(); assert.equal(h.reads, reads);
  assert.ok(!h.styles.has('is-yielding'));
});

test('resize breakpoint leaves desktop unchanged and restores yielding on compact widths', () => {
  const h = harness(); h.control(); h.start(); h.flush();
  h.media.matches = false; h.media.change(); h.flush();
  assert.ok(!h.styles.has('is-yielding'));
  h.media.matches = true; h.media.change(); h.flush();
  assert.ok(h.styles.has('is-yielding'));
});

test('dynamic controls and layout mutations update the ledger; own class writes do not loop', () => {
  const h = harness(); h.start(); h.flush(); assert.ok(!h.styles.has('is-yielding'));
  const action = h.control(); h.mutation([{ type: 'childList', target: {} }]); h.flush();
  assert.ok(h.styles.has('is-yielding'));
  h.mutation([{ type: 'attributes', target: h.floating }]); assert.equal(h.pending(), 0);
  action.hidden = true; h.mutation([{ type: 'attributes', target: action }]); h.flush();
  assert.ok(!h.styles.has('is-yielding'));
  action.hidden = false; h.resize(); h.flush(); assert.ok(h.styles.has('is-yielding'));
});

test('without IntersectionObserver, geometry fallback still yields only for enabled visible controls', () => {
  const h = harness({ intersection: false }), action = h.control(); action.disabled = true;
  h.start(); h.flush(); assert.ok(!h.styles.has('is-yielding'));
  action.disabled = false; action.visibility = 'hidden'; h.windowEvents.scroll(); h.flush();
  assert.ok(!h.styles.has('is-yielding'));
  action.visibility = 'visible'; h.windowEvents.scroll(); h.flush(); assert.ok(h.styles.has('is-yielding'));
});
