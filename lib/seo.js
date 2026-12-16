'use strict';

const { LOCALES, getLocale, listingPath } = require('./locale');
const CANONICAL_ORIGIN = 'https://website-virid-eta-qxoixeg218.vercel.app';
const MARKETING_PATHS = ['/', '/services.html', '/pricing.html', '/process.html', '/faq.html', '/about.html', '/partnerships.html', '/new-flat-inspection.html', '/resale-property-inspection.html', '/renovation-inspection.html'];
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
  const ordinary = items.flatMap(function (item) {
    if (item && (item.type === 'inspection_estate' || item.type === 'inspection_photo')) return [];
    if (!item || item.status !== 'published' || typeof item.id !== 'string') return [];
    const id = item.id;
    if (!id || id.length > 2000 || /[\u0000-\u001f\u007f]/.test(id) || seen.has(id)) return [];
    try { articlePath(id); } catch (_) { return []; }
    const inspectionCase = item.type === 'inspection_case';
    const estateName = inspectionCase ? text(item.estateName, 120) : '';
    const title = inspectionCase ? estateName : text(item.title, 200);
    const description = text(inspectionCase ? item.description : item.content, inspectionCase ? 2000 : 50000);
    const images = (Array.isArray(item.images) ? item.images.slice(0, 10) : []).map(safeImageUrl).filter(Boolean);
    const estateKey = estateName.normalize('NFKC').toLocaleLowerCase('zh-Hant').replace(/\s+/gu, '');
    if (!title || (inspectionCase ? !images.length : !description)) return [];
    seen.add(id);
    return [{
      id, title, content: inspectionCase ? description : description,
      type: inspectionCase ? 'inspection_case' : 'article',
      status: 'published',
      category: inspectionCase ? '檢驗個案' : text(item.category, 80) || '知識分享',
      excerpt: inspectionCase ? description : text(item.excerpt, 1000),
      date: typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : '',
      image: inspectionCase ? '' : safeImageUrl(item.image),
      images,
      ...(inspectionCase ? { estateName, estateKey, description } : {})
    }];
  });
  ordinary.forEach(function (item) { seen.add(item.id); });

  const estates = new Map();
  items.forEach(function (item) {
    if (!item || item.type !== 'inspection_estate' || item.status !== 'published' || typeof item.id !== 'string') return;
    const estateName = text(item.estateName, 120);
    const estateKey = estateName.normalize('NFKC').toLocaleLowerCase('zh-Hant').replace(/\s+/gu, '');
    if (!estateName || !estateKey || estates.has(item.id)) return;
    estates.set(item.id, { id: item.id, estateName, estateKey, description: text(item.description, 2000), photos: [] });
  });
  items.forEach(function (item) {
    if (!item || item.type !== 'inspection_photo' || typeof item.estateId !== 'string') return;
    const estate = estates.get(item.estateId);
    const image = safeImageUrl(item.image);
    if (!estate || !image) return;
    estate.photos.push({ image, date: typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : '', createdAt: typeof item.createdAt === 'string' ? item.createdAt : '' });
  });
  const estateAlbums = [];
  estates.forEach(function (estate) {
    if (!estate.photos.length) return;
    estate.photos.sort(function (a, b) { return String(b.date || b.createdAt).localeCompare(String(a.date || a.createdAt)); });
    const id = 'estate-album:' + estate.id;
    if (seen.has(id)) return;
    const description = estate.description;
    estateAlbums.push({
      id, title: estate.estateName, content: description, type: 'inspection_case', status: 'published',
      category: '檢驗個案', excerpt: description, date: estate.photos[0].date, image: '',
      images: estate.photos.map(function (photo) { return photo.image; }),
      estateName: estate.estateName, estateKey: estate.estateKey, description
    });
  });
  return ordinary.concat(estateAlbums);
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
    articles.filter(function (article) { return article.type !== 'inspection_case'; })
      .forEach(function (article) { paths.push(articlePath(article.id)); });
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
  const articleText = options.article && (options.article.excerpt || options.article.content);
  const description = options.article ? String(articleText || locale.description).replace(/\s+/g, ' ').slice(0, 160) : options.description || locale.description;
  const canonical = CANONICAL_ORIGIN + (options.article ? articlePath(options.article.id) : listingPath(options.locale));
  const image = options.article && (options.article.image || (options.article.type === 'inspection_case' && options.article.images[0])) || DEFAULT_IMAGE;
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

function normalizeEstateKey(value) {
  return text(value, 120).normalize('NFKC').toLocaleLowerCase('zh-Hant').replace(/\s+/gu, '');
}

function estateDomId(key) {
  return 'estate-' + Array.from(key).map(function (character) { return character.codePointAt(0).toString(16); }).join('-');
}

function groupInspectionCases(articles) {
  const groups = new Map();
  articles.filter(function (item) { return item.type === 'inspection_case'; }).forEach(function (item) {
    const key = item.estateKey || normalizeEstateKey(item.estateName);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, { key, estateName: item.estateName, records: [] });
    groups.get(key).records.push(item);
  });
  return Array.from(groups.values()).map(function (group) {
    group.records.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    return group;
  }).sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
}

function renderCasePhotoGrid(record, locale) {
  return '<div class="case-photo-grid">' + record.images.map(function (image, index) {
    return '<figure><img src="' + escapeHtml(articleImageSrc(image)) + '" alt="' + escapeHtml(record.estateName + ' ' + locale.casePhotoAlt + ' ' + (index + 1)) + '" loading="lazy" decoding="async"></figure>';
  }).join('') + '</div>';
}

function renderCaseEstateGroups(groups, locale, selectedEstateKey) {
  return groups.map(function (group) {
    const photoCount = group.records.reduce(function (count, record) { return count + record.images.length; }, 0);
    const cover = group.records[0] && group.records[0].images[0];
    const albums = group.records.map(function (record, index) {
      const date = record.date ? '<time datetime="' + escapeHtml(record.date) + '">' + escapeHtml(record.date) + '</time>' : '';
      const description = record.description ? '<div class="case-description" lang="zh-Hant"><h4>' + escapeHtml(locale.caseDescription) + '</h4>' + renderArticleBody(record.description) + '</div>' : '';
      return '<section class="case-album"><div class="case-album-heading"><h3 lang="zh-Hant">' + escapeHtml(locale.caseAlbum) + ' ' + (index + 1) + '</h3><span class="case-album-date">' + date + '</span></div>' + description + renderCasePhotoGrid(record, locale) + '</section>';
    }).join('');
    const isOpen = group.key === selectedEstateKey ? ' open' : '';
    return '<details class="case-estate" id="' + estateDomId(group.key) + '" data-estate-key="' + escapeHtml(group.key) + '"' + isOpen + '><summary>' +
      (cover ? '<span class="case-estate-cover"><img src="' + escapeHtml(articleImageSrc(cover)) + '" alt="" loading="lazy" decoding="async"></span>' : '') +
      '<span class="case-estate-title" lang="zh-Hant">' + escapeHtml(group.estateName) + '</span><span class="case-estate-summary">' + escapeHtml(locale.caseSummary(group.records.length, photoCount)) + '</span><span class="case-estate-chevron" aria-hidden="true"></span></summary>' +
      '<div class="case-estate-content">' + albums + '</div></details>';
  }).join('');
}

function renderArticlesPage(template, articles, options = {}) {
  const article = options.article;
  const locale = getLocale(options.locale);
  const caseGroups = groupInspectionCases(articles);
  const ordinaryArticles = articles.filter(function (item) { return item.type !== 'inspection_case'; });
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
      const note = '<span class="language-note">' + escapeHtml(locale.originalLanguage) + '</span>';
      return start + links.replace(/href="\/articles\.html"(?= aria-current="true")/, 'href="' + escapeHtml(articlePath(article.id)) + '"') + note + end;
    });
  }
  if (article) html = html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, () => '<h1>' + escapeHtml(article.title) + '</h1>');
  const cards = ordinaryArticles.map(function (item) {
    return '<article class="article-card" data-category="' + (item.category === '最新優惠' ? '最新優惠' : 'blog') + '"><a class="article-link" href="' + escapeHtml(articlePath(item.id)) + '"><div class="thumb">' +
      (item.image ? '<img src="' + escapeHtml(articleImageSrc(item.image)) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">' : '') +
      '</div><div class="body"><span class="tag" lang="">' + escapeHtml(articleCategoryLabel(item.category, locale)) + '</span>' +
      (locale.prefix ? '<p class="article-language" lang="' + locale.lang + '">' + escapeHtml(locale.originalLanguage) + '</p>' : '') +
      '<h3 lang="">' + escapeHtml(item.title) + '</h3><p lang="">' + escapeHtml(item.excerpt || item.content.slice(0, 160)) + '</p><div class="date">' + escapeHtml(item.date) + '</div><span class="read-more">' + escapeHtml(locale.readMore) + '</span></div></a></article>';
  }).join('');
  const caseMarkup = renderCaseEstateGroups(caseGroups, locale, options.selectedEstateKey || '');
  html = replaceEmptyDiv(html, 'case-list', article || options.notFound || options.unavailable ? '' : caseMarkup, Boolean(article || options.notFound || options.unavailable));
  html = html.replace(/<div\b(?=[^>]*\bid=["']case-list["'])[^>]*>/i, function (tag) {
    return tag.replace(/>$/, ' data-ssr="true">');
  });
  html = replaceEmptyDiv(html, 'article-list', article || options.notFound || options.unavailable ? '' : cards, true);
  const view = article ? 'detail' : options.notFound ? 'not-found' : options.unavailable ? 'unavailable' : 'list';
  html = html.replace(/<div\b(?=[^>]*\bid=["']article-list["'])[^>]*>/i, function (tag) {
    return tag.replace(/>$/, ' data-ssr="true" data-article-view="' + view + '">');
  });
  const detail = article ? '<a class="back-button" href="articles.html">← ' + escapeHtml(locale.back) + '</a><p class="article-meta">' + escapeHtml(articleCategoryLabel(article.category, locale)) + ' · ' + escapeHtml(article.date) + '</p>' +
    (article.type === 'inspection_case' ? (article.description ? '<div class="case-description article-copy" lang="zh-Hant"><h2>' + escapeHtml(locale.caseDescription) + '</h2>' + renderArticleBody(article.description) + '</div>' : '') + '<div class="case-detail-gallery">' + renderCasePhotoGrid(article, locale) + '</div>' :
      (article.image ? '<img class="article-cover" src="' + escapeHtml(articleImageSrc(article.image)) + '" alt="' + escapeHtml(article.title) + '">' : '') +
      '<div class="article-copy">' + renderArticleBody(article.content) + '</div>' +
      '<div class="article-gallery">' + article.images.map(function (image, index) { return '<img src="' + escapeHtml(articleImageSrc(image)) + '" alt="' + escapeHtml(article.title + ' 圖片 ' + (index + 1)) + '" loading="lazy">'; }).join('') + '</div>') :
    options.notFound || options.unavailable ? '<p>' + escapeHtml(options.unavailable ? locale.unavailable : locale.notFound) + '</p><a class="btn btn-dark" href="' + listingPath(options.locale) + '">' + escapeHtml(locale.back) + '</a>' : '';
  html = replaceEmptyDiv(html, 'article-detail', detail, !detail);
  const caseCount = caseGroups.length;
  const caseStatus = caseCount ? locale.countBefore + caseCount + (caseCount === 1 ? locale.countSingular : locale.countAfter) : locale.empty;
  html = html.replace(/<p\b(?=[^>]*\bid=["']article-status["'])[^>]*>[\s\S]*?<\/p>/i, '<p id="article-status" role="status"' + (detail || options.notFound || options.unavailable ? ' hidden' : '') + '>' + escapeHtml(caseStatus) + '</p>');
  if (detail) html = html.replace(/<div\b(?=[^>]*\bclass=["']article-filters["'])[^>]*>/i, function (tag) { return tag.replace(/>$/, ' hidden>'); });
  return html;
}

module.exports = { CANONICAL_ORIGIN, MARKETING_PATHS, escapeHtml, safeImageUrl, articlePath, publicArticles, robotsTxt, sitemapXml, renderArticlesPage };
