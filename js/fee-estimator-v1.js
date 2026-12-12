/* Local-only fee estimate. No submission, storage, analytics or network calls. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.YaboFeeEstimator = api;
    const start = () => api.attach(root.document);
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const rates = Object.freeze({ new: 3.5, secondhand: 4, renovation: 4 });
  const minimum = 1500;
  const messages = {
    'zh-Hant': {
      service: '請先選擇驗收類型。',
      empty: '請輸入單位的實用面積。',
      area: '請輸入大於 0 的有效實用面積（平方呎）。',
      label: '預計驗樓費用',
      minimum: '按限時優惠最低收費 HK$1,500 計算（原價最低收費 HK$1,800）。',
      formula: (area, rate, base) => `${area} 平方呎 × HK$${rate} = HK$${base}。`,
      rounded: '估算金額四捨五入至港幣小數點後兩位。'
    },
    'zh-Hans': {
      service: '请先选择验收类型。',
      empty: '请输入单位的实用面积。',
      area: '请输入大于 0 的有效实用面积（平方呎）。',
      label: '预计验楼费用',
      minimum: '按限时优惠最低收费 HK$1,500 计算（原价最低收费 HK$1,800）。',
      formula: (area, rate, base) => `${area} 平方呎 × HK$${rate} = HK$${base}。`,
      rounded: '估算金额四舍五入至港币小数点后两位。'
    },
    en: {
      service: 'Choose an inspection type first.',
      empty: 'Enter the property’s saleable area.',
      area: 'Enter a valid saleable area greater than 0 in square feet.',
      label: 'Estimated inspection fee',
      minimum: 'Limited-time offer minimum fee of HK$1,500 applied (regular minimum HK$1,800).',
      formula: (area, rate, base) => `${area} sq ft × HK$${rate} = HK$${base}.`,
      rounded: 'Estimates are rounded to the nearest Hong Kong cent.'
    }
  };

  function language(lang) {
    if (/^en(?:-|$)/i.test(lang || '')) return 'en';
    if (/^zh-(?:Hans|CN|SG)(?:-|$)/i.test(lang || '')) return 'zh-Hans';
    return 'zh-Hant';
  }

  function calculateFee(service, input) {
    if (!Object.prototype.hasOwnProperty.call(rates, service)) return { ok: false, error: 'service' };
    if (input === null || input === undefined || (typeof input === 'string' && !input.trim())) return { ok: false, error: 'empty' };
    if (!['string', 'number'].includes(typeof input)) return { ok: false, error: 'area' };
    const value = String(input).trim();
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return { ok: false, error: 'area' };
    const area = Number(value);
    const rate = rates[service];
    const rawFee = area * rate;
    if (!Number.isFinite(area) || area <= 0 || !Number.isFinite(rawFee) || rawFee * 100 > Number.MAX_SAFE_INTEGER) return { ok: false, error: 'area' };
    const baseFee = Math.round((rawFee + Number.EPSILON * rawFee) * 100) / 100;
    return { ok: true, area, rate, baseFee, fee: Math.max(minimum, baseFee), minimumApplied: rawFee < minimum };
  }

  function formatResult(result, lang) {
    const key = language(lang);
    const copy = messages[key];
    if (!result.ok) return { error: copy[result.error] };
    const number = (value, digits) => new Intl.NumberFormat(key, { maximumFractionDigits: digits }).format(value);
    return {
      label: copy.label,
      amount: `HK$${number(result.fee, 2)}`,
      detail: `${copy.formula(number(result.area, 20), number(result.rate, 1), number(result.baseFee, 2))} ${result.minimumApplied ? copy.minimum : copy.rounded}`
    };
  }

  function attach(doc) {
    const section = doc.querySelector('#fee-estimator');
    if (!section || section.dataset.feeAttached) return;
    const service = section.querySelector('#fee-service');
    const area = section.querySelector('#fee-area');
    const button = section.querySelector('#fee-calculate');
    const status = section.querySelector('#fee-status');
    const prompt = section.querySelector('#fee-prompt');
    if (!service || !area || !button || !status || !prompt) return;
    const reset = () => {
      status.replaceChildren();
      prompt.hidden = false;
      service.removeAttribute('aria-invalid');
      area.removeAttribute('aria-invalid');
      section.classList.remove('fee-estimator--error');
    };
    // Show feedback only when it falls outside the usable viewport (including
    // the sticky header and a mobile software keyboard). Keep keyboard focus.
    const revealStatus = () => {
      const win = doc.defaultView;
      if (!win) return;
      const viewport = win.visualViewport;
      const top = viewport ? viewport.offsetTop : 0;
      const bottom = top + (viewport ? viewport.height : win.innerHeight);
      const header = doc.querySelector('.site-header');
      const visibleTop = Math.max(top, header ? header.getBoundingClientRect().bottom : 0);
      const r = status.getBoundingClientRect();
      if (r.bottom > bottom - 8 || r.top < visibleTop + 8) {
        const desired = visibleTop + Math.max(8, (bottom - visibleTop - r.height) / 2);
        win.scrollBy({ top: r.top - desired, behavior: 'instant' });
      }
    };
    area.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        button.click();
      }
    });
    button.addEventListener('click', () => {
      reset();
      // Native number inputs sanitize malformed text to empty; badInput preserves the distinction.
      const result = area.validity && area.validity.badInput && service.value in rates
        ? { ok: false, error: 'area' }
        : calculateFee(service.value, area.value);
      const formatted = formatResult(result, doc.documentElement.lang);
      prompt.hidden = true;
      if (!result.ok) {
        (result.error === 'service' ? service : area).setAttribute('aria-invalid', 'true');
        section.classList.add('fee-estimator--error');
        status.textContent = formatted.error;
        revealStatus();
        return;
      }
      for (const [key, text] of Object.entries(formatted)) {
        const span = doc.createElement('span');
        span.className = `fee-estimator__${key}`;
        span.textContent = text;
        status.appendChild(span);
      }
      revealStatus();
    });
    service.addEventListener('change', reset);
    area.addEventListener('input', reset);
    section.dataset.feeAttached = 'true';
    section.hidden = false;
  }

  return Object.freeze({ calculateFee, formatResult, language, attach });
});
