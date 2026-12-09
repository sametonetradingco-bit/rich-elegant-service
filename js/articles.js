// The server delivers the public list and individual article pages in full.
// Keep native article links so the address, title and sharing tags stay together.
document.addEventListener('DOMContentLoaded', function () {
  const list = document.getElementById('article-list');
  const status = document.getElementById('article-status');
  const filters = document.querySelector('.article-filters');
  if (!list || list.hidden || !filters || !status) return;

  const cards = Array.from(list.querySelectorAll('.article-card'));
  filters.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-category]');
    if (!button || !filters.contains(button)) return;
    const choice = button.dataset.category;
    let count = 0;
    cards.forEach(function (card) {
      const offer = card.dataset.category === '最新優惠';
      const visible = choice === 'all' || (choice === 'blog' ? !offer : offer);
      card.hidden = !visible;
      if (visible) count++;
    });
    filters.querySelectorAll('button').forEach(function (item) {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    status.textContent = count ? '共 ' + count + ' 篇' : (cards.length ? '此分類暫無文章。' : '暫無文章或優惠，歡迎稍後再來查看。');
  });
});
