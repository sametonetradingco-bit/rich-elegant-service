'use strict';

const { LOCALES, getLocale, listingPath } = require('./locale');
const CANONICAL_ORIGIN = 'https://website-virid-eta-qxoixeg218.vercel.app';
const MARKETING_PATHS = ['/', '/services.html', '/pricing.html', '/process.html', '/faq.html', '/about.html', '/partnerships.html'];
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

function articleImageSrc(url) {
  return url.startsWith(CANONICAL_ORIGIN + '/assets/') ? url.slice(CANONICAL_ORIGIN.length) : url;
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
  const paths = Object.values(LOCALES).flatMap(function (locale) {
    return MARKETING_PATHS.map(function (pathname) { return locale.prefix + pathname; });
  });
  if (articles.length) {
    Object.keys(LOCALES).forEach(function (locale) { paths.push(listingPath(locale)); });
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
  const locale = getLocale(options.locale);
  const title = options.article ? options.article.title + ' | ' + locale.brand : options.title || locale.title;
  const description = options.article ? (options.article.excerpt || options.article.content).replace(/\s+/g, ' ').slice(0, 160) : options.description || locale.description;
  const canonical = CANONICAL_ORIGIN + (options.article ? articlePath(options.article.id) : listingPath(options.locale));
  const image = options.article && options.article.image || DEFAULT_IMAGE;
  return html.replace(/<head\b[^>]*>([\s\S]*?)<\/head>/i, function (_, head) {
    head = head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
      .replace(/<(?:meta|link)\b[^>]*>/gi, function (tag) {
        const name = attribute(tag, 'name');
        const property = attribute(tag, 'property');
        const rel = attribute(tag, 'rel');
        return ['description', 'robots'].includes(name) || name.startsWith('twitter:') || property.startsWith('og:') || property.startsWith('twitter:') || rel.split(/\s+/).includes('canonical') || /\bhreflang\s*=/i.test(tag) ? '' : tag;
      });
    const metadata = [
      '<title>' + escapeHtml(title) + '</title>',
      '<meta name="description" content="' + escapeHtml(description) + '">',
      '<link rel="canonical" href="' + escapeHtml(canonical) + '">',
      '<meta name="robots" content="' + (options.noindex ? 'noindex, follow' : 'index, follow') + '">',
      '<meta property="og:locale" content="' + locale.ogLocale + '">',
      '<meta property="og:site_name" content="' + escapeHtml(locale.brand) + '">',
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
    // Listing pages are localized UI; article bodies have no translated variants.
    const alternates = options.article || options.noindex || options.notFound || options.unavailable ? '' :
      Object.entries(LOCALES).map(function ([key, entry]) {
        return '<link rel="alternate" hreflang="' + entry.hreflang + '" href="' + CANONICAL_ORIGIN + listingPath(key) + '">';
      }).concat('<link rel="alternate" hreflang="x-default" href="' + CANONICAL_ORIGIN + '/articles.html">').join('\n    ');
    return '<head>' + head + '\n    ' + metadata + '\n    ' + alternates + '\n  </head>';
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

const ARTICLE_LINKS = new Set([
  '/services.html#new', '/pricing.html', '/process.html',
  'https://tcnatile.com/resource-center/faq/hollow-loose-tile/',
  'https://www.consumer.org.hk/tc/press-release/p-548-first-hand-properties',
  'https://www.srpa.gov.hk/tc/publicity-materials/purchasing-firsthand-properties/10.html'
]);

function articleInline(value, allowBold = true, allowLinks = true) {
  // Only renderer-owned tags are emitted; source text is escaped at every leaf.
  const tokens = /\*\*([^\n]+?)\*\*|\[([^\]\n]+)\]\(([^()\s]+)\)/g;
  let html = '';
  let offset = 0;
  for (const match of value.matchAll(tokens)) {
    html += escapeHtml(value.slice(offset, match.index));
    if (match[1] !== undefined && allowBold) {
      html += '<strong>' + articleInline(match[1], false, allowLinks) + '</strong>';
    } else if (match[2] !== undefined && allowLinks && ARTICLE_LINKS.has(match[3])) {
      html += '<a href="' + escapeHtml(match[3]) + '">' + articleInline(match[2], allowBold, false) + '</a>';
    } else {
      html += escapeHtml(match[0]);
    }
    offset = match.index + match[0].length;
  }
  return html + escapeHtml(value.slice(offset));
}

function renderArticleBody(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  // An isolated H2 block is the explicit editorial opt-in. Legacy copy stays exact.
  if (!/(?:^|\n[ \t]*\n)## [^\n]+(?:\n[ \t]*\n|$)/.test(normalized)) {
    return content.split(/\r?\n\s*\r?\n/).map(function (paragraph) {
      return '<p>' + escapeHtml(paragraph).replace(/\r?\n/g, '<br>') + '</p>';
    }).join('');
  }
  const lines = normalized.split('\n');
  const listType = line => /^- /.test(line) ? 'ul' : /^\d+\. /.test(line) ? 'ol' : '';
  const heading = line => /^(##|###) (.+)$/.exec(line);
  let html = '';
  for (let index = 0; index < lines.length;) {
    if (!lines[index].trim()) { index++; continue; }
    const title = heading(lines[index]);
    const type = listType(lines[index]);
    if (title) {
      const tag = title[1] === '##' ? 'h2' : 'h3';
      html += '<' + tag + '>' + articleInline(title[2]) + '</' + tag + '>';
      index++;
    } else if (type) {
      html += '<' + type + '>';
      while (index < lines.length && listType(lines[index]) === type) {
        html += '<li>' + articleInline(lines[index++].replace(/^(?:- |\d+\. )/, '')) + '</li>';
      }
      html += '</' + type + '>';
    } else {
      const paragraph = [];
      do { paragraph.push(articleInline(lines[index++])); }
      while (index < lines.length && lines[index].trim() && !heading(lines[index]) && !listType(lines[index]));
      html += '<p>' + paragraph.join('<br>') + '</p>';
    }
  }
  return html;
}

// Legacy article categories remain in storage; labels are editorial UI, not offers.
function articleCategoryLabel(category, locale) {
  if (!/^(?:驗窗|验窗|窗户检查|window(?: safety)? inspection)/i.test(category || '')) return category;
  if (locale.prefix === '/en') return 'Home inspection information';
  if (locale.prefix === '/zh-hans') return '住宅验房资讯';
  return '住宅驗樓資訊';
}

function renderArticlesPage(template, articles, options = {}) {
  const article = options.article;
  const locale = getLocale(options.locale);
  let html = replaceHead(template, options).replace(/(<html\b[^>]*\blang\s*=\s*)["'][^"']*["']/i, '$1"' + locale.lang + '"');
  if (article && /(?:^|\n)## /.test(article.content)) {
    const editorial = '<link rel="stylesheet" href="/css/editorial-v1.css">';
    const brand = /<link\b[^>]*href="\/css\/brand-system-v1\.css"[^>]*>/i;
    html = brand.test(html) ? html.replace(brand, tag => editorial + tag) : html.replace('</head>', editorial + '</head>');
  }
  if (article) {
    // Article bodies are original language only. Keep the active edition on its article;
    // other editions lead to their index, never pretend a translation exists.
    html = html.replace(/(<nav class="language-switch"[^>]*>)([\s\S]*?)(<\/nav>)/i, (_, start, links, end) => {
      const note = '<span class="language-note">本文只有繁體原文；其他語言選項會開啟網誌列表。</span>';
      return start + links.replace(/href="\/articles\.html"(?= aria-current="true")/, 'href="' + escapeHtml(articlePath(article.id)) + '"') + note + end;
    });
  }
  if (article) html = html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, () => '<h1>' + escapeHtml(article.title) + '</h1>');
  const cards = articles.map(function (item) {
    return '<article class="article-card" data-category="' + (item.category === '最新優惠' ? '最新優惠' : 'blog') + '"><a class="article-link" href="' + escapeHtml(articlePath(item.id)) + '"><div class="thumb">' +
      (item.image ? '<img src="' + escapeHtml(articleImageSrc(item.image)) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">' : '') +
      '</div><div class="body"><span class="tag" lang="">' + escapeHtml(articleCategoryLabel(item.category, locale)) + '</span>' +
      (locale.prefix ? '<p class="article-language" lang="' + locale.lang + '">' + escapeHtml(locale.originalLanguage) + '</p>' : '') +
      '<h3 lang="">' + escapeHtml(item.title) + '</h3><p lang="">' + escapeHtml(item.excerpt || item.content.slice(0, 160)) + '</p><div class="date">' + escapeHtml(item.date) + '</div><span class="read-more">' + escapeHtml(locale.readMore) + '</span></div></a></article>';
  }).join('');
  html = replaceEmptyDiv(html, 'article-list', article || options.notFound || options.unavailable ? '' : cards, Boolean(article || options.notFound || options.unavailable));
  const view = article ? 'detail' : options.notFound ? 'not-found' : options.unavailable ? 'unavailable' : 'list';
  html = html.replace(/<div\b(?=[^>]*\bid=["']article-list["'])[^>]*>/i, function (tag) {
    return tag.replace(/>$/, ' data-ssr="true" data-article-view="' + view + '">');
  });
  const detail = article ? '<a class="back-button" href="articles.html">← ' + escapeHtml(locale.back) + '</a><p class="article-meta">' + escapeHtml(articleCategoryLabel(article.category, locale)) + ' · ' + escapeHtml(article.date) + '</p>' +
    (article.image ? '<img class="article-cover" src="' + escapeHtml(articleImageSrc(article.image)) + '" alt="' + escapeHtml(article.title) + '">' : '') +
    '<div class="article-copy">' + renderArticleBody(article.content) + '</div>' +
    '<div class="article-gallery">' + article.images.map(function (image, index) { return '<img src="' + escapeHtml(articleImageSrc(image)) + '" alt="' + escapeHtml(article.title + ' 圖片 ' + (index + 1)) + '" loading="lazy">'; }).join('') + '</div>' :
    options.notFound || options.unavailable ? '<p>' + escapeHtml(options.unavailable ? locale.unavailable : locale.notFound) + '</p><a class="btn btn-dark" href="' + listingPath(options.locale) + '">' + escapeHtml(locale.back) + '</a>' : '';
  html = replaceEmptyDiv(html, 'article-detail', detail, !detail);
  html = html.replace(/<p\b(?=[^>]*\bid=["']article-status["'])[^>]*>[\s\S]*?<\/p>/i, '<p id="article-status" role="status"' + (detail ? ' hidden' : '') + '>' + escapeHtml(articles.length ? locale.countBefore + articles.length + (articles.length === 1 ? locale.countSingular || locale.countAfter : locale.countAfter) : locale.empty) + '</p>');
  if (detail) html = html.replace(/<div\b(?=[^>]*\bclass=["']article-filters["'])[^>]*>/i, function (tag) { return tag.replace(/>$/, ' hidden>'); });
  return html;
}

module.exports = { CANONICAL_ORIGIN, MARKETING_PATHS, escapeHtml, safeImageUrl, articlePath, publicArticles, robotsTxt, sitemapXml, renderArticlesPage };
