// The server delivers estate albums and individual articles in full HTML.
// This script only switches between those server-rendered content categories.
document.addEventListener('DOMContentLoaded', function () {
  const list = document.getElementById('article-list');
  const caseList = document.getElementById('case-list');
  const status = document.getElementById('article-status');
  const filters = document.querySelector('.article-filters');
  if (!list || !caseList || !filters || !status || list.dataset.articleView !== 'list') return;

  const language = document.documentElement.lang.toLowerCase();
  const labels = language.indexOf('en') === 0 ? {
    group: 'Content categories', cases: 'Inspection cases', blog: 'Blog', offers: 'Latest offers',
    estateCount: function (count) { return count + (count === 1 ? ' estate' : ' estates'); },
    articleCount: function (count) { return count + (count === 1 ? ' article' : ' articles'); },
    emptyCases: 'No published inspection cases yet.', emptyBlog: 'No articles in this category yet.',
    emptyOffers: 'No offers in this category yet.'
  } : language.indexOf('zh-hans') === 0 ? {
    group: '内容分类', cases: '验房案例', blog: '博客', offers: '最新优惠',
    estateCount: function (count) { return '共 ' + count + ' 个屋苑'; },
    articleCount: function (count) { return '共 ' + count + ' 篇'; },
    emptyCases: '暂无已发布验房案例。', emptyBlog: '此分类暂无文章。',
    emptyOffers: '此分类暂无优惠。'
  } : {
    group: '內容分類', cases: '檢驗個案', blog: '網誌', offers: '最新優惠',
    estateCount: function (count) { return '共 ' + count + ' 個屋苑'; },
    articleCount: function (count) { return '共 ' + count + ' 篇'; },
    emptyCases: '暫未有已發佈檢驗個案。', emptyBlog: '此分類暫無網誌。',
    emptyOffers: '此分類暫無優惠。'
  };
  const cards = Array.from(list.querySelectorAll('.article-card'));
  const estates = Array.from(caseList.querySelectorAll('.case-estate'));
  const buttons = Array.from(filters.querySelectorAll('button[data-category]'));
  filters.setAttribute('aria-label', labels.group);
  buttons.forEach(function (button) {
    const category = button.dataset.category;
    const label = category === 'cases' ? labels.cases : category === 'blog' ? labels.blog : labels.offers;
    button.textContent = label;
    button.setAttribute('aria-label', label);
  });

  function applyFilter(button) {
    if (!button) return;
    const choice = button.dataset.category;
    const showCases = choice === 'cases';
    caseList.hidden = !showCases;
    list.hidden = showCases;
    let count = 0;
    cards.forEach(function (card) {
      const offer = ['最新優惠', '最新优惠', 'offers', 'offer'].indexOf(card.dataset.category) !== -1;
      const visible = choice === 'blog' ? !offer : choice === 'offers' ? offer : false;
      card.hidden = !visible;
      if (visible) count++;
    });
    buttons.forEach(function (item) {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    if (showCases) status.textContent = estates.length ? labels.estateCount(estates.length) : labels.emptyCases;
    else status.textContent = count ? labels.articleCount(count) : choice === 'offers' ? labels.emptyOffers : labels.emptyBlog;
  }

  const defaultButton = buttons.find(function (button) { return button.dataset.category === 'cases'; }) || buttons[0];
  applyFilter(defaultButton);
  filters.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-category]');
    if (!button || !filters.contains(button)) return;
    applyFilter(button);
  });
});
