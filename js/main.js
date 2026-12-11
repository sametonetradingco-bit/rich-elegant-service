/* ========================================
   雅博工程公司 - Global JavaScript
   ======================================== */

// Mark that JS is active (enables CSS animations)
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', function () {

  const language = document.documentElement.lang.toLowerCase();
  const menuLabels = language.indexOf('en') === 0
    ? { open: 'Open menu', close: 'Close menu' }
    : language.indexOf('zh-hans') === 0
      ? { open: '打开菜单', close: '关闭菜单' }
      : { open: '開啟選單', close: '關閉選單' };

  // ---- Mobile menu toggle ----
  const menuToggle = document.querySelector('.menu-toggle');
  const mainNav = document.querySelector('.main-nav');
  if (menuToggle && mainNav) {
    function setMenuState(isOpen) {
      mainNav.classList.toggle('open', isOpen);
      menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      menuToggle.setAttribute('aria-label', isOpen ? menuLabels.close : menuLabels.open);
      document.body.classList.toggle('menu-open', isOpen);

      const spans = menuToggle.querySelectorAll('span');
      spans[0].style.transform = isOpen ? 'rotate(45deg) translate(5px, 5px)' : '';
      spans[1].style.opacity = isOpen ? '0' : '';
      spans[2].style.transform = isOpen ? 'rotate(-45deg) translate(5px, -5px)' : '';
    }

    setMenuState(false);

    menuToggle.addEventListener('click', function () {
      setMenuState(!mainNav.classList.contains('open'));
    });

    // The compact navigation precedes its toggle in document order. Keep
    // disclosure keyboard order intuitive without trapping focus on the page.
    menuToggle.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab' || !mainNav.classList.contains('open')) return;
      if (event.shiftKey) { setMenuState(false); return; }
      const first = mainNav.querySelector('a[href]');
      if (first) { event.preventDefault(); first.focus(); }
    });
    mainNav.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab' || !mainNav.classList.contains('open')) return;
      const links = mainNav.querySelectorAll('a[href]');
      if ((event.shiftKey && event.target === links[0]) ||
          (!event.shiftKey && event.target === links[links.length - 1])) {
        event.preventDefault();
        setMenuState(false);
        const next = !event.shiftKey && document.querySelector('.language-picker > summary');
        (next || menuToggle).focus();
      }
    });
    document.addEventListener('focusin', function (event) {
      if (mainNav.classList.contains('open') && !mainNav.contains(event.target) &&
          !menuToggle.contains(event.target)) setMenuState(false);
    });

    // Close menu when clicking a link
    mainNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuState(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && mainNav.classList.contains('open')) {
        setMenuState(false);
        menuToggle.focus();
      }
    });

    // The desktop menu must not inherit mobile scroll locking after a resize.
    const compactMenu = window.matchMedia('(max-width: 1120px)');
    function onMenuBreakpointChange() { setMenuState(false); }
    if (compactMenu.addEventListener) {
      compactMenu.addEventListener('change', onMenuBreakpointChange);
    } else if (compactMenu.addListener) {
      compactMenu.addListener(onMenuBreakpointChange);
    }
  }

  // ---- Header scroll effect ----
  const header = document.querySelector('.site-header');
  if (header) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    });
  }

  setupMobileActionClearance();

  // ---- FAQ Accordion ----
  const questions = document.querySelectorAll('.faq-question');
  function setAnswer(btn, open) {
    const item = btn.closest('.faq-item');
    const answer = item.querySelector('.faq-answer');
    item.classList.toggle('active', open);
    btn.setAttribute('aria-expanded', String(open));
    answer.hidden = !open;
  }
  questions.forEach(function (btn, index) {
    const answer = btn.closest('.faq-item').querySelector('.faq-answer');
    if (!answer.id) answer.id = 'faq-panel-' + (index + 1);
    btn.setAttribute('aria-controls', answer.id);
    setAnswer(btn, btn.getAttribute('aria-expanded') === 'true');
    btn.addEventListener('click', function () {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      questions.forEach(function (other) { setAnswer(other, other === btn && open); });
    });
  });

  // ---- Scroll fade-in animation ----
  const fadeEls = document.querySelectorAll('.fade-in, .fb-enter');
  if (fadeEls.length && typeof window.IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        const threshold = entry.target.classList.contains('fb-enter') ? 0 : 0.15;
        if (entry.isIntersecting && entry.intersectionRatio >= threshold) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: [0, 0.15] });
    fadeEls.forEach(function (el) { observer.observe(el); });
  } else {
    // Legacy fades need a visible state. Fieldbook entries are visible by default.
    document.querySelectorAll('.fade-in').forEach(function (el) { el.classList.add('visible'); });
  }

  // ---- Active nav link ----
  function pagePath(pathname) {
    return pathname.replace(/\/index\.html$/, '/');
  }
  if (mainNav) {
    const links = Array.from(mainNav.querySelectorAll('a:not(.nav-cta)'));
    function markActiveNav(current, state) {
      links.forEach(function (link) {
        link.classList.toggle('active', link === current);
        if (link === current) link.setAttribute('aria-current', state);
        else link.removeAttribute('aria-current');
      });
    }
    function syncActiveNav() {
      const here = window.location;
      const matches = links.filter(function (link) {
        return link.origin === here.origin && pagePath(link.pathname) === pagePath(here.pathname);
      });
      // Prefer a matching section link over its parent page. The booking CTA
      // is an action, not a section tab; unrelated fragments keep the page tab.
      const section = here.hash && matches.find(function (link) { return link.hash === here.hash; });
      const current = section || matches.find(function (link) { return !link.hash; });
      if (!current) return; // Preserve the template's selection on other routes.
      markActiveNav(current, section ? 'location' : 'page');
    }
    syncActiveNav();
    window.addEventListener('hashchange', syncActiveNav);
    window.addEventListener('pageshow', syncActiveNav);

    // On the long homepage, move the current marker with the visible content.
    // Other routes keep their normal page-based active item and all hrefs stay unchanged.
    const homeLink = links[0];
    const here = window.location;
    if (homeLink && homeLink.origin === here.origin && pagePath(homeLink.pathname) === pagePath(here.pathname)) {
      const routeLink = function (filename) {
        return links.find(function (link) { return pagePath(link.pathname).endsWith('/' + filename); });
      };
      const bySection = [];
      function addScrollSection(selector, link) {
        const element = document.querySelector(selector);
        if (element && link) bySection.push({ element: element, link: link });
      }
      addScrollSection('.fb-hero', homeLink);
      addScrollSection('#inspection-scope', homeLink);
      addScrollSection('#home-services', routeLink('services.html'));
      addScrollSection('.fb-why', links.find(function (link) { return link.hash === '#why-choose-us'; }));
      // Customer stories continue the benefits section; they are not a blog index.
      addScrollSection('#client-cases', links.find(function (link) { return link.hash === '#why-choose-us'; }));
      addScrollSection('#home-process', routeLink('process.html'));
      const faqLink = routeLink('faq.html');
      addScrollSection('#faq', faqLink);
      const pricingLink = routeLink('pricing.html');
      Array.from(document.querySelectorAll('#faq .home-faq-item')).forEach(function (item, index) {
        bySection.push({ element: item, link: index === 0 && pricingLink ? pricingLink : faqLink });
      });

      if (bySection.length) {
        let framePending = false;
        function syncScrollNav() {
          const header = document.querySelector('.site-header');
          const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
          const activationLine = Math.max(0, headerBottom) + Math.min(120, Math.max(60, window.innerHeight * 0.15));
          let current = bySection[0].link;
          bySection.forEach(function (item) {
            if (item.element.getBoundingClientRect().top <= activationLine) current = item.link;
          });
          markActiveNav(current, current === homeLink ? 'page' : 'location');
        }
        function scheduleScrollNav() {
          if (framePending) return;
          framePending = true;
          const update = function () {
            framePending = false;
            syncScrollNav();
          };
          if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(update);
          else window.setTimeout(update, 0);
        }
        syncScrollNav();
        window.addEventListener('scroll', scheduleScrollNav, { passive: true });
        window.addEventListener('resize', scheduleScrollNav);
        window.addEventListener('hashchange', scheduleScrollNav);
        window.addEventListener('pageshow', scheduleScrollNav);
      }
    }
  }

  // ---- Year in footer ----
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
});

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = String(value == null ? '' : value);
  return div.innerHTML;
}

function safeImageUrl(url) {
  if (typeof url !== 'string') return '';
  if (url.indexOf('/uploads/') === 0 || /^https?:\/\//i.test(url)) return url;
  return '';
}

// Keep the persistent booking shortcut except where it covers a foreground action.
function setupMobileActionClearance() {
  const floating = document.querySelector('.whatsapp-float');
  if (!floating) return;
  const compact = window.matchMedia('(max-width: 1120px)');
  const selector = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex]';
  const nearby = new Set();
  let frame = 0;
  let settlingUntil = 0;

  function schedule() {
    if (!frame) frame = window.requestAnimationFrame(check);
  }
  // IntersectionObserver keeps the ledger viewport-sized instead of measuring
  // every link on a long FAQ page on each scroll. Initial/new entries are checked
  // immediately, before the observer's asynchronous first notification.
  const observer = typeof window.IntersectionObserver === 'function'
    ? new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) nearby.add(entry.target);
        else nearby.delete(entry.target);
      });
      schedule();
    }, { rootMargin: '100px 0px' }) : null;

  function refresh() {
    if (observer) observer.disconnect();
    nearby.clear();
    document.querySelectorAll(selector).forEach(function (el) {
      if (el === floating || floating.contains(el)) return;
      // The full-bleed photo link covers the whole hero in landscape. Its centre
      // still opens the photo; it must not hide the booking shortcut in the corner.
      if (el.matches('a.fb-banner-link')) return;
      nearby.add(el);
      if (observer) observer.observe(el);
    });
    schedule();
  }

  function check() {
    frame = 0;
    let collision = false;
    if (compact.matches) {
      // visibility:hidden remains measurable, so yielding never causes oscillation.
      const f = floating.getBoundingClientRect();
      for (const el of nearby) {
        if (!el.isConnected || el.disabled || !el.getClientRects().length) continue;
        const r = el.getBoundingClientRect();
        // Include a small focus-outline clearance, not viewport-specific offsets.
        if (r.width && r.height && r.left < f.right + 4 && r.right > f.left - 4 &&
            r.top < f.bottom + 4 && r.bottom > f.top - 4) {
          const style = window.getComputedStyle(el);
          if (style.visibility !== 'hidden' && style.visibility !== 'collapse') {
            collision = true;
            break;
          }
        }
      }
    }
    floating.classList.toggle('is-yielding', collision);
    // Short layout/transform transitions may move controls without a scroll event.
    // No polling is left running on a settled page or at desktop widths.
    if (compact.matches && performance.now() < settlingUntil) schedule();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', schedule, { passive: true });
    window.visualViewport.addEventListener('scroll', schedule, { passive: true });
  }
  if (compact.addEventListener) compact.addEventListener('change', schedule);
  else if (compact.addListener) compact.addListener(schedule);
  document.addEventListener('toggle', schedule, true);
  document.addEventListener('focusin', schedule);
  document.addEventListener('load', schedule, true);
  ['transitionrun', 'animationstart'].forEach(function (type) {
    document.addEventListener(type, function (event) {
      if (event.target === floating || floating.contains(event.target)) return;
      settlingUntil = performance.now() + 700;
      schedule();
    }, true);
  });
  ['transitionend', 'transitioncancel', 'animationend'].forEach(function (type) {
    document.addEventListener(type, schedule, true);
  });
  if (typeof window.ResizeObserver === 'function') {
    const resizeObserver = new window.ResizeObserver(schedule);
    document.querySelectorAll('main, .site-header, .site-footer').forEach(function (el) {
      resizeObserver.observe(el);
    });
  }
  if (typeof window.MutationObserver === 'function') {
    const mutations = new window.MutationObserver(function (records) {
      const relevant = records.filter(function (record) {
        return record.target !== floating && !floating.contains(record.target);
      });
      if (relevant.some(function (record) { return record.type === 'childList'; })) refresh();
      else if (relevant.length) schedule();
    });
    mutations.observe(document.body, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'open', 'disabled', 'aria-expanded']
    });
  }
  refresh();
}
