'use strict';

// Editorial content is authored once on the original site. These messages are
// UI copy only: there is deliberately no runtime article translation service.
const LOCALES = {
  'zh-Hant': {
    prefix: '', lang: 'zh-Hant-HK', hreflang: 'zh-Hant', ogLocale: 'zh_HK', brand: '雅博工程公司',
    title: '香港住宅驗樓文章及優惠｜雅博工程公司',
    description: '雅博網誌分享住宅驗樓及收樓檢查資訊；最新服務收費請參閱收費標準頁。',
    unavailableTitle: '文章暫時無法載入 | 雅博工程公司',
    unavailable: '文章暫時無法載入，請稍後再試。',
    notFoundTitle: '文章不存在或尚未發佈 | 雅博工程公司',
    notFoundDescription: '文章不存在或尚未發佈，請返回網誌查看已發佈文章。',
    notFound: '文章不存在或尚未發佈。', back: '返回網誌／最新優惠', readMore: '閱讀全文 →',
    empty: '暫無文章或優惠，歡迎稍後再來查看。', emptyCategory: '此分類暫無文章。',
    countBefore: '共 ', countAfter: ' 篇', originalLanguage: '保留作者原文（未翻譯）',
    pageNotFound: '找不到頁面', home: '返回主頁'
  },
  'zh-hans': {
    prefix: '/zh-hans', lang: 'zh-Hans', hreflang: 'zh-Hans', ogLocale: 'zh_CN', brand: '雅博工程公司',
    title: '香港住宅验楼文章及优惠｜雅博工程公司',
    description: '浏览雅博分享的住宅验楼及收楼检查资讯；最新服务收费请参阅收费标准页。',
    unavailableTitle: '文章暂时无法加载 | 雅博工程公司',
    unavailable: '文章暂时无法加载，请稍后再试。',
    notFoundTitle: '文章不存在或尚未发布 | 雅博工程公司',
    notFoundDescription: '文章不存在或尚未发布，请返回博客查看已发布文章。',
    notFound: '文章不存在或尚未发布。', back: '返回博客／最新优惠', readMore: '阅读原文 →',
    empty: '暂无文章或优惠，欢迎稍后再来查看。', emptyCategory: '此分类暂无文章。',
    countBefore: '共 ', countAfter: ' 篇', originalLanguage: '保留作者原文（未翻译）',
    pageNotFound: '找不到页面', home: '返回主页'
  },
  en: {
    prefix: '/en', lang: 'en', hreflang: 'en', ogLocale: 'en_HK', brand: 'Rich Elegant Service Co.',
    title: 'Home Inspection Articles & Offers | Rich Elegant Service Co.',
    description: 'Browse Hong Kong home inspection articles and offers. See the Pricing page for current fees.',
    unavailableTitle: 'Articles temporarily unavailable | Rich Elegant Service Co.',
    unavailable: 'Articles are temporarily unavailable. Please try again later.',
    notFoundTitle: 'Article not found or not yet published | Rich Elegant Service Co.',
    notFoundDescription: 'This article does not exist or has not been published. Return to the blog to read published articles.',
    notFound: 'This article does not exist or has not been published.', back: 'Back to blog & offers', readMore: 'Read original →',
    empty: 'No articles or offers yet. Please check back later.', emptyCategory: 'No articles in this category yet.',
    countBefore: '', countAfter: ' articles', countSingular: ' article', originalLanguage: 'Author’s original-language article (not translated)',
    pageNotFound: 'Page not found', home: 'Back to home'
  }
};
function getLocale(key) { return LOCALES[key] || LOCALES['zh-Hant']; }
function listingPath(key) { return getLocale(key).prefix + '/articles.html'; }
module.exports = { LOCALES, getLocale, listingPath };
