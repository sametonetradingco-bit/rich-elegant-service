// The server delivers the public list and individual article pages in full.
// Keep native article links and the author's original article text unchanged.
document.addEventListener('DOMContentLoaded', function () {
  const list = document.getElementById('article-list');
  const status = document.getElementById('article-status');
  const filters = document.querySelector('.article-filters');
  if (!list || list.hidden || !filters || !status) return;

  const language = document.documentElement.lang.toLowerCase();
  const labels = language.indexOf('en') === 0 ? {
    group: 'Article categories', all: 'All', blog: 'Blog', offers: 'Latest offers',
    count: function (count) { return count + (count === 1 ? ' article' : ' articles'); },
    emptyCategory: 'No articles in this category yet.',
    empty: 'No articles or offers yet. Please check back later.'
  } : language.indexOf('zh-hans') === 0 ? {
    group: '文章分类', all: '全部', blog: '博客', offers: '最新优惠',
    count: function (count) { return '共 ' + count + ' 篇'; },
    emptyCategory: '此分类暂无文章。',
    empty: '暂无文章或优惠，欢迎稍后再来查看。'
  } : {
    group: '文章分類', all: '全部', blog: '網誌', offers: '最新優惠',
    count: function (count) { return '共 ' + count + ' 篇'; },
    emptyCategory: '此分類暫無文章。',
    empty: '暫無文章或優惠，歡迎稍後再來查看。'
  };
  const cards = Array.from(list.querySelectorAll('.article-card'));
  const buttons = Array.from(filters.querySelectorAll('button[data-category]'));
  filters.setAttribute('aria-label', labels.group);
  buttons.forEach(function (button) {
    const category = button.dataset.category;
    const label = category === 'all' ? labels.all : category === 'blog' ? labels.blog : labels.offers;
    button.textContent = label;
    button.setAttribute('aria-label', label);
  });

  function applyFilter(button) {
    if (!button) return;
    const choice = button.dataset.category;
    let count = 0;
    cards.forEach(function (card) {
      // Category values are source data, not the translated labels on buttons.
      const offer = ['最新優惠', '最新优惠', 'offers', 'offer'].indexOf(card.dataset.category) !== -1;
      const visible = choice === 'all' || (choice === 'blog' ? !offer : offer);
      card.hidden = !visible;
      if (visible) count++;
    });
    buttons.forEach(function (item) {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    status.textContent = count ? labels.count(count) : (cards.length ? labels.emptyCategory : labels.empty);
  }

  applyFilter(buttons.find(function (button) { return button.getAttribute('aria-pressed') === 'true'; }) || buttons[0]);
  filters.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-category]');
    if (!button || !filters.contains(button)) return;
    applyFilter(button);
  });
});
