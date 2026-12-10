# 雅博工程公司網站

RICH ELEGANT SERVICE CO. 專注提供住宅驗樓服務，包括新樓收樓、二手樓及裝修完工驗收。網站包含服務範圍、收費標準、驗樓流程、常見問題、聯絡方式，以及可管理的網誌和最新優惠。

## 本機預覽

安裝 Node.js 20 或以上版本，然後執行：

```sh
npm ci
npm start
```

網站預設在 `http://localhost:3000`，管理頁面為 `http://localhost:3000/admin/`。可使用 `PORT` 指定其他連接埠。

## 文章及優惠管理

登入後可新增、修改、刪除文章，儲存草稿，並上傳封面、相片及宣傳單圖片。優惠請選擇「最新優惠」分類。每張圖片最多 3MB，每篇文章最多 10 張內文圖片；支援 JPG、PNG、GIF 和 WebP。草稿不會在公開網站出現。

上傳完成後才可儲存文章。公開頁面會顯示文章全文及圖片，並提供全部、網誌及最新優惠分類。

## 正式網站設定

公開部署需要設定以下環境變數：

- `ADMIN_PASSWORD`：管理員密碼。正式網站不可使用本機預設密碼。
- `ARTICLE_READ_WRITE_TOKEN`：私人 Vercel Blob 儲存空間，用於保存文章及草稿。
- `BLOB_READ_WRITE_TOKEN`：公開 Vercel Blob 儲存空間，用於相片及宣傳單圖片。
- `ADMIN_SESSION_SECRET`：可選的登入簽署密鑰；未設定時由管理員密碼產生。

文章資料使用私人儲存，公開 API 只傳回已發佈文章。圖片儲存在公開空間，請只上傳可公開的相片及宣傳單。文章更新使用版本核對，避免同時編輯時覆蓋他人的改動。

本機預設將文章保存在 `data/articles.json`，圖片保存在 `uploads/`。測試可使用 `DATA_DIR` 及 `UPLOAD_DIR` 指向獨立資料夾。未接通雲端儲存時，正式網站不會假裝儲存成功。

## 品牌及內容

`assets/logo-icon.jpeg` 及 `assets/logo-full.jpeg` 是使用者提供的原始標誌，未修改圖片。頁面以顯示範圍調整四周空白，保留標誌比例。

新樓驗收每呎 $3.5，二手樓及裝修驗收每呎 $4.0，最低消費均為 $1,500。預約毋須訂金。驗樓完成後 24 小時內交付報告，客人收到報告後才支付全費。花園、天台及覆驗另行報價。

電話及 WhatsApp：6412 7082。電郵：stcy0707@yahoo.com.hk。傳真：3007 0677。服務採預約制，24 小時接聽電話及 WhatsApp。

### 首頁客戶見證及驗樓個案

`data/home-cases.json` 只收錄已核實、獲准在三語網站公開的雅博客戶原話或自家驗樓個案。沒有所需授權時保持 `[]`；首頁不顯示空區塊。請勿提交客戶電話、完整地址、原始對話或授權書。授權憑證另行保存，不隨網站發佈。

每項資料設 `kind`（`case` 或 `testimonial`）及 `copy`，內含 `zh-Hant`、`en`、`zh-Hans` 三份文字。個案填 `title` 和 `finding`，如有確實跟進才填 `followUp`；客評填 `quote` 和經同意的 `attribution`。先確認原話及譯文範圍，再設 `publishApproved: true`。更新或撤下時，修改或移除記錄，執行 `python3 tools/build-locales.py`、`python3 -m unittest discover -s tools -p 'test_home_cases.py'` 及 `npm test`，將來源和生成的首頁一起發佈；不需更動網誌後台。

## 檢查

```sh
npm test
```

測試使用獨立暫存資料，不會改動正式文章。上線前另需檢查電腦及手機畫面、管理員登入、圖片上傳、草稿、發佈、文章全文，以及重新載入後的資料保存。
