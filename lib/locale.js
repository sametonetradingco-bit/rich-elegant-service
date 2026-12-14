'use strict';

// Editorial content is authored once on the original site. These messages are
// UI copy only: there is deliberately no runtime article translation service.
const LOCALES = {
  'zh-Hant': {
    prefix: '', lang: 'zh-Hant-HK', hreflang: 'zh-Hant', ogLocale: 'zh_HK', brand: '雅博工程公司',
    title: '香港住宅驗樓個案相簿｜雅博工程公司',
    description: '按屋苑瀏覽香港住宅驗樓個案相片，了解雅博的實地檢驗記錄。',
    unavailableTitle: '檢驗個案暫時無法載入 | 雅博工程公司',
    unavailable: '檢驗個案暫時無法載入，請稍後再試。',
    notFoundTitle: '個案不存在或尚未發佈 | 雅博工程公司',
    notFoundDescription: '個案不存在或尚未發佈，請返回檢驗個案查看已發佈內容。',
    notFound: '個案不存在或尚未發佈。', back: '返回檢驗個案', readMore: '閱讀全文 →',
    empty: '暫未有已發佈檢驗個案。', emptyCategory: '此分類暫無內容。',
    countBefore: '共 ', countAfter: ' 個屋苑', countSingular: ' 個屋苑', originalLanguage: '個案描述以繁體中文提供',
    caseAlbum: '驗樓個案', caseDescription: '個案描述', casePhotoAlt: '驗樓個案相片', caseNote: '相片只展示已獲授權公開的住宅檢驗個案。',
    caseSummary: function (albums, photos) { return albums + ' 個案 · ' + photos + ' 張相片'; },
    pageNotFound: '找不到頁面', home: '返回主頁'
  },
  'zh-hans': {
    prefix: '/zh-hans', lang: 'zh-Hans', hreflang: 'zh-Hans', ogLocale: 'zh_CN', brand: '雅博工程公司',
    title: '香港住宅验楼案例相册｜雅博工程公司',
    description: '按屋苑浏览香港住宅验楼案例照片，了解雅博的实地检验记录。',
    unavailableTitle: '验房案例暂时无法加载 | 雅博工程公司',
    unavailable: '验房案例暂时无法加载，请稍后再试。',
    notFoundTitle: '案例不存在或尚未发布 | 雅博工程公司',
    notFoundDescription: '案例不存在或尚未发布，请返回验房案例查看已发布内容。',
    notFound: '案例不存在或尚未发布。', back: '返回验房案例', readMore: '阅读原文 →',
    empty: '暂无已发布验房案例。', emptyCategory: '此分类暂无内容。',
    countBefore: '共 ', countAfter: ' 个屋苑', countSingular: ' 个屋苑', originalLanguage: '案例描述以繁体中文提供',
    caseAlbum: '验楼案例', caseDescription: '案例描述', casePhotoAlt: '验楼案例照片', caseNote: '照片仅展示已获授权公开的住宅检验案例。',
    caseSummary: function (albums, photos) { return albums + ' 个案例 · ' + photos + ' 张照片'; },
    pageNotFound: '找不到页面', home: '返回主页'
  },
  en: {
    prefix: '/en', lang: 'en', hreflang: 'en', ogLocale: 'en_HK', brand: 'Rich Elegant Service Co.',
    title: 'Hong Kong Property Inspection Cases | Rich Elegant Service Co.',
    description: 'Browse residential inspection photo albums by estate and view real inspection records from Rich Elegant Service Co.',
    unavailableTitle: 'Inspection cases temporarily unavailable | Rich Elegant Service Co.',
    unavailable: 'Inspection cases are temporarily unavailable. Please try again later.',
    notFoundTitle: 'Case not found or not yet published | Rich Elegant Service Co.',
    notFoundDescription: 'This case does not exist or has not been published. Return to the inspection cases page.',
    notFound: 'This case does not exist or has not been published.', back: 'Back to inspection cases', readMore: 'Read original →',
    empty: 'No published inspection cases yet.', emptyCategory: 'No content in this category yet.',
    countBefore: '', countAfter: ' estates', countSingular: ' estate', originalLanguage: 'Case descriptions are provided in Traditional Chinese',
    caseAlbum: 'Inspection case', caseDescription: 'Case description', casePhotoAlt: 'Home inspection case photo', caseNote: 'Photos show residential inspection cases approved for public display.',
    caseSummary: function (albums, photos) { return albums + (albums === 1 ? ' case' : ' cases') + ' · ' + photos + (photos === 1 ? ' photo' : ' photos'); },
    pageNotFound: 'Page not found', home: 'Back to home'
  }
};
function getLocale(key) { return LOCALES[key] || LOCALES['zh-Hant']; }
function listingPath(key) { return getLocale(key).prefix + '/articles.html'; }
module.exports = { LOCALES, getLocale, listingPath };
