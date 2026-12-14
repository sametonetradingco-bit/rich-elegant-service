const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { calculateFee, formatResult, language, attach } = require('../js/fee-estimator-v1');

test('new-home rate, minimum and boundary follow the published policy', () => {
  assert.deepEqual(calculateFee('new', '500'), { ok: true, area: 500, rate: 3.5, baseFee: 1750, fee: 1750, minimumApplied: false });
  assert.equal(calculateFee('new', 400).fee, 1500);
  assert.equal(calculateFee('new', 400).minimumApplied, true);
  assert.equal(calculateFee('new', 0.01).fee, 1500);
  assert.equal(calculateFee('new', 429).fee, 1501.5);
});

test('second-hand and renovation rates have the same HK$1,500 floor', () => {
  for (const service of ['secondhand', 'renovation']) {
    assert.equal(calculateFee(service, 500).fee, 2000);
    assert.equal(calculateFee(service, 374.5).fee, 1500);
    assert.equal(calculateFee(service, 375).minimumApplied, false);
    assert.equal(calculateFee(service, 375).fee, 1500);
  }
});

test('decimals are preserved in area and monetary estimates round to cents', () => {
  assert.equal(calculateFee('new', ' 500.01 ').area, 500.01);
  assert.equal(calculateFee('new', '500.01').fee, 1750.04);
  assert.equal(calculateFee('new', '500.5').fee, 1751.75);
  assert.equal(calculateFee('renovation', '500.125').fee, 2000.5);
  assert.equal(calculateFee('new', '.5').fee, 1500);
});

test('empty and invalid inputs never fabricate an estimate', () => {
  for (const service of ['', 'supervision', 'window', 'garden', 'rooftop', 'reinspection', '__proto__', 'toString', undefined]) {
    assert.deepEqual(calculateFee(service, 500), { ok: false, error: 'service' });
  }
  for (const area of ['', '  ', null, undefined]) assert.deepEqual(calculateFee('new', area), { ok: false, error: 'empty' });
  for (const area of [0, -1, '-1', 'NaN', NaN, Infinity, 'Infinity', '500 sqft', '1,000', '0x20', '1e3', true, [], {}, '9'.repeat(400), 1e14]) {
    assert.deepEqual(calculateFee('new', area), { ok: false, error: 'area' }, String(area));
  }
});

test('runtime output and validation are localized in all three editions', () => {
  assert.equal(language('en-HK'), 'en');
  assert.equal(language('zh-Hans-CN'), 'zh-Hans');
  assert.equal(language('zh-Hant-HK'), 'zh-Hant');
  const estimate = calculateFee('new', 400);
  for (const [lang, label, floor] of [
    ['en', 'Estimated inspection fee', /minimum fee/],
    ['zh-Hant-HK', '預計驗樓費用', /最低收費/],
    ['zh-Hans', '预计验楼费用', /最低收费/]
  ]) {
    const formatted = formatResult(estimate, lang);
    assert.equal(formatted.label, label);
    assert.equal(formatted.amount, 'HK$1,500');
    assert.match(formatted.detail, floor);
    assert.match(formatted.detail, lang === 'en' ? /limited-time offer/i : /限時優惠|限时优惠/);
    assert.match(formatted.detail, lang === 'en' ? /regular minimum HK\$1,800/ : /原價最低收費 HK\$1,800|原价最低收费 HK\$1,800/);
    for (const error of ['service', 'empty', 'area']) assert.ok(formatResult({ ok: false, error }, lang).error);
  }
  assert.match(formatResult(calculateFee('new', '500.01'), 'en').amount, /1,750\.04/);
});

test('fee estimator selection labels are clear across every published locale', () => {
  const pages = [
    ['index.html', '驗收類型（必選）'],
    ['pricing.html', '驗收類型（必選）'],
    ['en/index.html', 'Inspection type (required)'],
    ['en/pricing.html', 'Inspection type (required)'],
    ['zh-hans/index.html', '验收类型（必选）'],
    ['zh-hans/pricing.html', '验收类型（必选）']
  ];
  for (const [file, label] of pages) {
    const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.ok(html.includes(`<label for="fee-service">${label}</label>`), `${file} should show ${label}`);
  }
});

// Minimal DOM harness exercises the ordinary browser wiring without dependencies.
function fixture(lang = 'en') {
  function element() {
    return {
      hidden: false, value: '', textContent: '', dataset: {}, attributes: {}, children: [], listeners: {},
      classList: { add() {}, remove() {} },
      addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; },
      replaceChildren() { this.children = []; this.textContent = ''; },
      appendChild(child) { this.children.push(child); },
      fire(name) { for (const fn of this.listeners[name] || []) fn(); }
    };
  }
  const section = element();
  section.hidden = true;
  const elements = Object.fromEntries(['service', 'area', 'calculate', 'status', 'prompt'].map(id => [`#fee-${id}`, element()]));
  section.querySelector = id => elements[id];
  const doc = { readyState: 'complete', documentElement: { lang }, querySelector: () => section, createElement: element };
  return { doc, section, elements };
}

test('attaches once, starts unfilled, validates on explicit button, clears stale output on edit', () => {
  const { doc, section, elements: e } = fixture();
  attach(doc);
  attach(doc);
  assert.equal(section.hidden, false);
  assert.equal(e['#fee-service'].value, '');
  assert.equal(e['#fee-area'].value, '');
  assert.equal(e['#fee-calculate'].listeners.click.length, 1);
  e['#fee-calculate'].fire('click');
  assert.match(e['#fee-status'].textContent, /Choose/);
  assert.equal(e['#fee-service'].attributes['aria-invalid'], 'true');
  e['#fee-service'].value = 'new';
  e['#fee-service'].fire('change');
  e['#fee-calculate'].fire('click');
  assert.match(e['#fee-status'].textContent, /Enter the property/);
  e['#fee-area'].validity = { badInput: true };
  e['#fee-calculate'].fire('click');
  assert.match(e['#fee-status'].textContent, /greater than 0/);
  e['#fee-area'].validity.badInput = false;
  e['#fee-area'].value = '500';
  e['#fee-calculate'].fire('click');
  assert.equal(e['#fee-status'].children[1].textContent, 'HK$1,750');
  assert.equal(e['#fee-prompt'].hidden, true);
  e['#fee-area'].fire('input');
  assert.equal(e['#fee-status'].children.length, 0);
  assert.equal(e['#fee-prompt'].hidden, false);
  assert.equal(e['#fee-area'].attributes['aria-invalid'], undefined);
});

test('ordinary browser script initializes without CommonJS', () => {
  const { doc, section } = fixture('zh-Hans');
  const window = { document: doc };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/fee-estimator-v1.js'), 'utf8'), { window, Intl });
  assert.equal(section.hidden, false);
  assert.equal(typeof window.YaboFeeEstimator.calculateFee, 'function');
});

test('absent or incomplete estimator markup is safely left alone', () => {
  assert.doesNotThrow(() => attach({ querySelector: () => null }));
  const { doc, section } = fixture();
  section.querySelector = () => null;
  attach(doc);
  assert.equal(section.hidden, true);
});
