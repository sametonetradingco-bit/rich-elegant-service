(function () {
  'use strict';

  var list = document.getElementById('home-article-list');
  var status = document.getElementById('home-article-status');
  var section = document.getElementById('home-articles');
  if (!list || !status || !section) return;

  var language = (document.documentElement.lang || '').toLowerCase();
  var labels = language.indexOf('en') === 0 ? {
    all: 'All', blog: 'Blog', offer: 'Latest offers',
    original: 'Original article in Traditional Chinese',
    readMore: 'Read article',
    count: function (n) { return n + (n === 1 ? ' article' : ' articles'); },
    empty: 'No published articles or offers yet. Please check back later.',
    error: 'Articles are temporarily unavailable. Please visit the articles page.'
  } : language.indexOf('zh-hans') === 0 ? {
    all: '全部', blog: '博客', offer: '最新优惠',
    original: '文章原文为繁体中文', readMore: '阅读文章',
    count: function (n) { return '共 ' + n + ' 篇'; },
    empty: '暂无已发布文章或优惠，欢迎稍后再来查看。',
    error: '文章暂时无法载入，请前往网志页面查看。'
  } : {
    all: '全部', blog: '網誌', offer: '最新優惠',
    original: '文章以繁體中文撰寫', readMore: '閱讀文章',
    count: function (n) { return '共 ' + n + ' 篇'; },
    empty: '暫無已發布文章或優惠，歡迎稍後再來查看。',
    error: '文章暫時無法載入，請前往網誌頁面查看。'
  };

  var filters = section.querySelector('.article-filters');
  var buttons = filters ? Array.prototype.slice.call(filters.querySelectorAll('button[data-category]')) : [];
  var articles = [];
  var selected = 'all';

  function isOffer(article) {
    var category = String(article.category || '').toLowerCase();
    return ['最新優惠', '最新优惠', 'offers', 'offer'].indexOf(category) !== -1;
  }

  function safeImageUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      var url = new URL(value, window.location.origin);
      if (url.protocol === 'https:' || (url.origin === window.location.origin && (url.pathname.indexOf('/assets/') === 0 || url.pathname.indexOf('/uploads/') === 0))) {
        return url.href;
      }
    } catch (_) { /* Ignore malformed editorial image paths. */ }
    return '';
  }

  function createCard(article) {
    var card = document.createElement('article');
    card.className = 'article-card';
    card.dataset.category = isOffer(article) ? '最新優惠' : 'blog';

    var link = document.createElement('a');
    link.className = 'article-link';
    link.href = 'articles.html?id=' + encodeURIComponent(String(article.id || ''));

    var thumb = document.createElement('div');
    thumb.className = 'thumb';
    var imageUrl = safeImageUrl(article.image);
    if (imageUrl) {
      var image = document.createElement('img');
      image.src = imageUrl;
      image.alt = String(article.title || '');
      image.loading = 'lazy';
      image.decoding = 'async';
      thumb.appendChild(image);
    }

    var body = document.createElement('div');
    body.className = 'body';
    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = isOffer(article) ? labels.offer : labels.blog;
    body.appendChild(tag);

    if (language.indexOf('zh-hant') !== 0) {
      var languageNote = document.createElement('p');
      languageNote.className = 'article-language';
      languageNote.lang = language.indexOf('en') === 0 ? 'en' : 'zh-Hans';
      languageNote.textContent = labels.original;
      body.appendChild(languageNote);
    }

    var heading = document.createElement('h3');
    heading.lang = 'zh-Hant';
    heading.textContent = String(article.title || '');
    body.appendChild(heading);

    var excerpt = document.createElement('p');
    excerpt.lang = 'zh-Hant';
    excerpt.textContent = String(article.excerpt || article.content || '').slice(0, 220);
    body.appendChild(excerpt);

    var date = document.createElement('div');
    date.className = 'date';
    date.textContent = String(article.date || '');
    body.appendChild(date);

    var readMore = document.createElement('span');
    readMore.className = 'read-more';
    readMore.textContent = labels.readMore;
    body.appendChild(readMore);

    link.appendChild(thumb);
    link.appendChild(body);
    card.appendChild(link);
    return card;
  }

  function applyFilter(choice) {
    selected = choice;
    var matching = articles.filter(function (article) {
      return choice === 'all' || (choice === 'offers' ? isOffer(article) : !isOffer(article));
    }).slice(0, 3);
    list.replaceChildren();
    matching.forEach(function (article) { list.appendChild(createCard(article)); });
    buttons.forEach(function (button) {
      var active = button.dataset.category === selected;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    status.textContent = matching.length ? labels.count(matching.length) : labels.empty;
  }

  buttons.forEach(function (button) {
    var category = button.dataset.category;
    button.textContent = category === 'all' ? labels.all : category === 'offers' ? labels.offer : labels.blog;
    button.setAttribute('aria-label', button.textContent);
  });
  if (filters) {
    filters.setAttribute('aria-label', language.indexOf('en') === 0 ? 'Article categories' : language.indexOf('zh-hans') === 0 ? '文章分类' : '文章分類');
    filters.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-category]');
      if (!button || !filters.contains(button)) return;
      applyFilter(button.dataset.category);
    });
  }

  fetch('/api/articles', { headers: { Accept: 'application/json' }, cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('Article request failed: ' + response.status);
      return response.json();
    })
    .then(function (records) {
      if (!Array.isArray(records)) throw new Error('Invalid article response');
      articles = records.filter(function (article) {
        return article && typeof article === 'object' && (!article.status || article.status === 'published') && article.id && article.title;
      }).sort(function (a, b) {
        return String(b.date || '').localeCompare(String(a.date || ''));
      });
      applyFilter('all');
    })
    .catch(function () {
      status.textContent = labels.error;
    });
})();
