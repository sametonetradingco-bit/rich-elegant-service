(function () {
  'use strict';

  var list = document.getElementById('home-article-list');
  var status = document.getElementById('home-article-status');
  var section = document.getElementById('home-articles');
  if (!list || !status || !section) return;

  var language = (document.documentElement.lang || '').toLowerCase();
  var labels = language.indexOf('en') === 0 ? {
    viewEstate: 'View estate cases', caseLabel: 'Inspection cases',
    estateCount: function (n) { return n + (n === 1 ? ' estate' : ' estates'); },
    albumSummary: function (albums, photos) { return albums + (albums === 1 ? ' case' : ' cases') + ' · ' + photos + (photos === 1 ? ' photo' : ' photos'); },
    emptyCases: 'No published inspection cases yet. Please check back later.',
    error: 'Content is temporarily unavailable. Please visit the inspection cases page.'
  } : language.indexOf('zh-hans') === 0 ? {
    viewEstate: '查看屋苑案例', caseLabel: '验房案例',
    estateCount: function (n) { return '共 ' + n + ' 个屋苑'; },
    albumSummary: function (albums, photos) { return albums + ' 个案例 · ' + photos + ' 张照片'; },
    emptyCases: '暂无已发布验房案例，欢迎稍后再来查看。',
    error: '内容暂时无法加载，请前往验房案例页面查看。'
  } : {
    viewEstate: '查看屋苑個案', caseLabel: '個案',
    estateCount: function (n) { return '共 ' + n + ' 個屋苑'; },
    albumSummary: function (albums, photos) { return albums + ' 個案 · ' + photos + ' 張相片'; },
    emptyCases: '暫未有已發佈檢驗個案，歡迎稍後再來查看。',
    error: '內容暫時無法載入，請前往檢驗個案頁面查看。'
  };

  var cases = [];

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

  function estateDomId(key) {
    return 'estate-' + Array.from(key).map(function (character) { return character.codePointAt(0).toString(16); }).join('-');
  }

  function groupedCases() {
    var groups = new Map();
    cases.forEach(function (article) {
      var name = String(article.estateName || '').trim();
      var key = String(article.estateKey || name.normalize('NFKC').toLocaleLowerCase().replace(/\s+/gu, ''));
      if (!key || !name) return;
      if (!groups.has(key)) groups.set(key, { key: key, name: name, cases: [] });
      groups.get(key).cases.push(article);
    });
    return Array.from(groups.values()).map(function (group) {
      group.cases.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
      return group;
    }).sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
  }

  function createEstateCard(group) {
    var photos = group.cases.reduce(function (count, item) {
      return count + (Array.isArray(item.images) ? item.images.filter(safeImageUrl).length : 0);
    }, 0);
    var firstPhoto = group.cases.reduce(function (found, item) {
      if (found) return found;
      var images = Array.isArray(item.images) ? item.images : [];
      return images.map(safeImageUrl).find(Boolean) || '';
    }, '');
    var card = document.createElement('article');
    card.className = 'article-card case-preview-card';
    var link = document.createElement('a');
    link.className = 'article-link';
    link.href = 'articles.html?estate=' + encodeURIComponent(group.key) + '#' + estateDomId(group.key);
    link.setAttribute('aria-label', labels.viewEstate + '：' + group.name);

    var thumb = document.createElement('div');
    thumb.className = 'thumb case-preview-thumb';
    if (firstPhoto) {
      var image = document.createElement('img');
      image.src = firstPhoto;
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      thumb.appendChild(image);
    }

    var body = document.createElement('div');
    body.className = 'body';
    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = labels.caseLabel;
    body.appendChild(tag);

    var heading = document.createElement('h3');
    heading.lang = 'zh-Hant';
    heading.textContent = group.name;
    body.appendChild(heading);

    var summary = document.createElement('p');
    summary.className = 'case-preview-summary';
    summary.lang = 'zh-Hant';
    summary.textContent = labels.albumSummary(group.cases.length, photos);
    body.appendChild(summary);

    var action = document.createElement('span');
    action.className = 'read-more';
    action.textContent = labels.viewEstate + ' →';
    body.appendChild(action);

    link.appendChild(thumb);
    link.appendChild(body);
    card.appendChild(link);
    return card;
  }

  fetch('/api/articles', { headers: { Accept: 'application/json' }, cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('Case request failed: ' + response.status);
      return response.json();
    })
    .then(function (records) {
      if (!Array.isArray(records)) throw new Error('Invalid case response');
      cases = records.filter(function (article) {
        return article && typeof article === 'object' && article.type === 'inspection_case' && (!article.status || article.status === 'published') && article.id && article.title;
      });
      var groups = groupedCases();
      list.replaceChildren();
      groups.slice(0, 3).forEach(function (group) { list.appendChild(createEstateCard(group)); });
      status.textContent = groups.length ? labels.estateCount(groups.length) : labels.emptyCases;
    })
    .catch(function () {
      status.textContent = labels.error;
    });
})();
