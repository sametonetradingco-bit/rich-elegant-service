/* Native details/summary and real links also work when JavaScript is off. */
(() => {
  const picker = document.querySelector('details.language-picker');
  if (!picker) return;
  const trigger = picker.querySelector('summary');
  const menu = document.querySelector('.menu-toggle');
  const links = [...picker.querySelectorAll('nav a[hreflang]')];
  const paths = links.map(link => link.getAttribute('href'));
  const syncFragment = () => {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { id = ''; }
    const target = id && document.getElementById(id);
    const hash = target && target.closest('main') && !picker.closest('.language-utility') ? location.hash : '';
    links.forEach((link, index) => link.setAttribute('href', paths[index] + hash));
  };
  syncFragment();
  window.addEventListener('hashchange', syncFragment);
  trigger.addEventListener('click', () => {
    if (menu && menu.getAttribute('aria-expanded') === 'true') menu.click();
  });
  if (menu) menu.addEventListener('click', () => { picker.open = false; });
  document.addEventListener('click', event => {
    if (picker.open && !picker.contains(event.target)) picker.open = false;
  });
  document.addEventListener('focusin', event => {
    if (picker.open && !picker.contains(event.target)) picker.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      picker.open = false;
      trigger.focus();
      event.preventDefault();
    }
  });
  window.addEventListener('pageshow', () => { picker.open = false; syncFragment(); });
})();
