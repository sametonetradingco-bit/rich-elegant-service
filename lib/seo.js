'use strict';

const CANONICAL_ORIGIN = 'https://website-virid-eta-qxoixeg218.vercel.app';
const MARKETING_PATHS = ['/', '/services.html', '/pricing.html', '/process.html', '/faq.html', '/about.html'];
const LIST_TITLE = '香港驗樓網誌及最新優惠｜雅博工程公司';
const LIST_DESCRIPTION = '雅博工程公司的驗樓網誌及優惠專頁。最新收費以收費標準頁為準，預約前可透過 WhatsApp 查詢。';
const DEFAULT_IMAGE = CANONICAL_ORIGIN + '/assets/logo-full.jpeg';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
  });
}

function text(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function safeImageUrl(value) {
  if (typeof value !== 'string' || value.length > 2000 || /[\u0000-\u0020\\]/.test(value)) return '';
  try {
    const url = new URL(value, CANONICAL_ORIGIN);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    if (url.origin === CANONICAL_ORIGIN && !/^\/(assets|uploads)\//.test(url.pathname)) return '';
    // Relative image URLs must point at the site's public asset directories.
    if (!/^https?:\/\//i.test(value) && !/^\/?(assets|uploads)\//.test(value)) return '';
    return url.href;
  } catch (_) { return ''; }
}

function articlePath(id) {
  return '/articles.html?id=' + encodeURIComponent(id);
}

// One public projection is shared by discovery, HTML and unauthenticated APIs.
// Never inspect a session or expose arbitrary catalog properties here.
function publicArticles(items) {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  return items.flatMap(function (item) {
    if (!item || item.status !== 'published' || typeof item.id !== 'string') return [];
    const id = item.id;
    if (!id || id.length > 2000 || /[\u0000-\u001f\u007f]/.test(id) || seen.has(id)) return [];
    try { articlePath(id); } catch (_) { return []; }
    const title = text(item.title, 200);
    const content = text(item.content, 50000);
    if (!title || !content) return [];
    seen.add(id);
    return [{
      id, title, content,
      status: 'published',
      category: text(item.category, 80) || '知識分享',
      excerpt: text(item.excerpt, 1000),
      date: typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : '',
      image: safeImageUrl(item.image),
      images: (Array.isArray(item.images) ? item.images.slice(0, 10) : []).map(safeImageUrl).filter(Boolean)
    }];
  });
}

function robotsTxt() {
  // Admin/API responses are crawlable so crawlers can see their noindex header.
  return 'User-agent: *\nAllow: /\n\nSitemap: ' + CANONICAL_ORIGIN + '/sitemap.xml\n';
}

function sitemapXml(articles) {
  const paths = MARKETING_PATHS.slice();
  if (articles.length) {
    paths.push('/articles.html');
    articles.forEach(function (article) { paths.push(articlePath(article.id)); });
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paths.map(function (pathname) {
      return '  <url><loc>' + escapeHtml(CANONICAL_ORIGIN + pathname) + '</loc></url>';
    }).join('\n') + '\n</urlset>\n';
}

function attribute(tag, name) {
  const match = tag.match(new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
  return match ? (match[1] || match[2] || match[3] || '').toLowerCase() : '';
}

function replaceHead(html, options) {
  const title = options.article ? options.article.title + ' | 雅博工程公司' : options.title || LIST_TITLE;
  const description = options.article ? (options.article.excerpt || options.article.content).replace(/\s+/g, ' ').slice(0, 160) : options.description || LIST_DESCRIPTION;
  const canonical = CANONICAL_ORIGIN + (options.article ? articlePath(options.article.id) : '/articles.html');
  const image = options.article && options.article.image || DEFAULT_IMAGE;
  return html.replace(/<head\b[^>]*>([\s\S]*?)<\/head>/i, function (_, head) {
    head = head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
      .replace(/<(?:meta|link)\b[^>]*>/gi, function (tag) {
        const name = attribute(tag, 'name');
        const property = attribute(tag, 'property');
        const rel = attribute(tag, 'rel');
        return ['description', 'robots'].includes(name) || name.startsWith('twitter:') || property.startsWith('og:') || property.startsWith('twitter:') || rel.split(/\s+/).includes('canonical') ? '' : tag;
      });
    const metadata = [
      '<title>' + escapeHtml(title) + '</title>',
      '<meta name="description" content="' + escapeHtml(description) + '">',
      '<link rel="canonical" href="' + escapeHtml(canonical) + '">',
      '<meta name="robots" content="' + (options.noindex ? 'noindex, follow' : 'index, follow') + '">',
      '<meta property="og:locale" content="zh_HK">',
      '<meta property="og:site_name" content="雅博工程公司">',
      '<meta property="og:title" content="' + escapeHtml(title) + '">',
      '<meta property="og:description" content="' + escapeHtml(description) + '">',
      '<meta property="og:url" content="' + escapeHtml(canonical) + '">',
      '<meta property="og:image" content="' + escapeHtml(image) + '">',
      '<meta property="og:type" content="' + (options.article ? 'article' : 'website') + '">',
      '<meta name="twitter:card" content="summary">',
      '<meta name="twitter:title" content="' + escapeHtml(title) + '">',
      '<meta name="twitter:description" content="' + escapeHtml(description) + '">',
      '<meta name="twitter:image" content="' + escapeHtml(image) + '">'
    ].join('\n    ');
    return '<head>' + head + '\n    ' + metadata + '\n  </head>';
  });
}

function replaceEmptyDiv(html, id, content, hidden) {
  const expression = new RegExp('<div\\b(?=[^>]*\\bid=["\']' + id + '["\'])[^>]*>\\s*</div>', 'i');
  return html.replace(expression, function (tag) {
    let opening = tag.slice(0, tag.indexOf('>') + 1).replace(/\s+hidden(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi, '');
    if (hidden) opening = opening.replace(/>$/, ' hidden>');
    return opening + content + '</div>';
  });
}

function renderArticlesPage(template, articles, options = {}) {
  const article = options.article;
  let html = replaceHead(template, options);
  if (article) html = html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, () => '<h1>' + escapeHtml(article.title) + '</h1>');
  const cards = articles.map(function (item) {
    return '<article class="article-card" data-category="' + (item.category === '最新優惠' ? '最新優惠' : 'blog') + '"><a class="article-link" href="' + escapeHtml(articlePath(item.id)) + '"><div class="thumb">' +
      (item.image ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">' : '') +
      '</div><div class="body"><span class="tag">' + escapeHtml(item.category) + '</span><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.excerpt || item.content.slice(0, 160)) + '</p><div class="date">' + escapeHtml(item.date) + '</div><span class="read-more">閱讀全文 →</span></div></a></article>';
  }).join('');
  html = replaceEmptyDiv(html, 'article-list', article || options.notFound || options.unavailable ? '' : cards, Boolean(article || options.notFound || options.unavailable));
  const view = article ? 'detail' : options.notFound ? 'not-found' : options.unavailable ? 'unavailable' : 'list';
  html = html.replace(/<div\b(?=[^>]*\bid=["']article-list["'])[^>]*>/i, function (tag) {
    return tag.replace(/>$/, ' data-ssr="true" data-article-view="' + view + '">');
  });
  const detail = article ? '<a class="back-button" href="articles.html">← 返回網誌／最新優惠</a><p class="article-meta">' + escapeHtml(article.category) + ' · ' + escapeHtml(article.date) + '</p>' +
    (article.image ? '<img class="article-cover" src="' + escapeHtml(article.image) + '" alt="' + escapeHtml(article.title) + '">' : '') +
    '<div class="article-copy">' + article.content.split(/\r?\n\s*\r?\n/).map(function (paragraph) { return '<p>' + escapeHtml(paragraph).replace(/\r?\n/g, '<br>') + '</p>'; }).join('') + '</div>' +
    '<div class="article-gallery">' + article.images.map(function (image, index) { return '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(article.title + ' 圖片 ' + (index + 1)) + '" loading="lazy">'; }).join('') + '</div>' :
    options.notFound || options.unavailable ? '<p>' + (options.unavailable ? '文章暫時無法載入，請稍後再試。' : '文章不存在或尚未發佈。') + '</p><a class="btn btn-dark" href="/articles.html">返回網誌／最新優惠</a>' : '';
  html = replaceEmptyDiv(html, 'article-detail', detail, !detail);
  html = html.replace(/<p\b(?=[^>]*\bid=["']article-status["'])[^>]*>[\s\S]*?<\/p>/i, '<p id="article-status" role="status"' + (detail ? ' hidden' : '') + '>' + (articles.length ? '共 ' + articles.length + ' 篇' : '暫無文章或優惠，歡迎稍後再來查看。') + '</p>');
  if (detail) html = html.replace(/<div\b(?=[^>]*\bclass=["']article-filters["'])[^>]*>/i, function (tag) { return tag.replace(/>$/, ' hidden>'); });
  return html;
}

module.exports = { CANONICAL_ORIGIN, MARKETING_PATHS, escapeHtml, safeImageUrl, articlePath, publicArticles, robotsTxt, sitemapXml, renderArticlesPage };
