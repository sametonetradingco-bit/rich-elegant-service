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

  // ---- FAQ Accordion ----
  document.querySelectorAll('.faq-question').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const item = btn.closest('.faq-item');
      const answer = item.querySelector('.faq-answer');
      const isActive = item.classList.contains('active');

      // Close all
      document.querySelectorAll('.faq-item').forEach(function (i) {
        i.classList.remove('active');
        i.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
        i.querySelector('.faq-answer').style.maxHeight = null;
      });

      // Open clicked (if it was closed)
      if (!isActive) {
        item.classList.add('active');
        btn.setAttribute('aria-expanded', 'true');
        answer.style.maxHeight = answer.scrollHeight + 'px';
      }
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
  const currentPath = pagePath(window.location.pathname);
  document.querySelectorAll('.main-nav a').forEach(function (link) {
    const destination = new URL(link.href, window.location.href);
    if (destination.origin === window.location.origin && !destination.hash &&
        pagePath(destination.pathname) === currentPath) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
  });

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
