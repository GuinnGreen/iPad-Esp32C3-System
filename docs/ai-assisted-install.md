# AI 協助安裝

把下面這段貼給 Claude Code、Codex 或其他可操作終端機的 AI：

```text
請幫我安裝這個 iPad 盤點系統。請先閱讀 AGENTS.md，優先使用 npm run setup:teacher 透過 Vercel CLI 與 Supabase CLI 代辦部署。我沒有程式經驗，請一次只叫我做一件事；帳號密碼只讓我在官方登入頁輸入，不要要求我手動建立環境變數或找 Supabase Project URL。
```

## 老師要準備

- GitHub 帳號
- Vercel 帳號
- Supabase 帳號
- Jamf Pro 匯出的 iPad 裝置清單 CSV
- 學校 Wi-Fi 名稱與密碼

## AI 會代辦

- 安裝套件
- 登入 Vercel CLI
- 登入 Supabase CLI
- 建立或連結 Vercel project
- 建立或連結 Supabase project
- 套用資料庫 schema
- 產生系統安全密鑰
- 設定 Vercel production secrets
- 部署網站
- 檢查 Jamf CSV 欄位
- 引導 ESP32 Wi-Fi 設定

## 老師只需要做

- 在官方網站登入
- 在官方授權畫面按確認
- 上傳 Jamf CSV
- 在 ESP32 設定頁輸入學校 Wi-Fi

不要把帳號密碼、Wi-Fi 密碼、Supabase key、scanner token 貼到 GitHub。
