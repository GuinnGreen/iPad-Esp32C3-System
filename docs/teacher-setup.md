# 老師手動備援流程

這份文件只在 AI 或 CLI 無法代辦時使用。正常情況請先使用 `docs/ai-assisted-install.md`。

## 1. 登入帳號

請先登入：

- GitHub
- Vercel
- Supabase

密碼只輸入在官方網站，不要貼給 AI。

## 2. 請 AI 跑安裝助手

請 AI 在專案資料夾執行：

```bash
npm install
npm run setup:teacher
```

看到 Vercel 或 Supabase 登入畫面時，老師在官方頁面完成登入與授權。

## 3. 匯入 Jamf Pro 裝置清單

1. 從 Jamf Pro 匯出 iPad inventory CSV。
2. 打開部署後的網站。
3. 登入管理頁。
4. 到「匯入清單」。
5. 選擇 Jamf Pro 裝置清單 CSV。
6. 先按「預覽匯入」。
7. 確認車號、iPad 數量、教師機沒有錯誤後，按「套用匯入」。

Username 規則：

- `01_學生01` 代表第 1 車學生機。
- `教師_01` 代表第 1 車教師機。
- 其他名稱會匯入為特殊設備。

## 4. 設定 ESP32 Wi-Fi

1. ESP32 第一次開機後，找 Wi-Fi 熱點 `iPad-Inventory-Setup`。
2. 用手機或電腦連上。
3. 打開設定頁。
4. 輸入學校 Wi-Fi 名稱與密碼。
5. 輸入系統網址、scanner id、scanner token。
6. 儲存後重新啟動 ESP32。

如果學校 Wi-Fi 更換，請重設 ESP32 設定後重新填寫。

## 5. 安全提醒

不要上傳或公開：

- Wi-Fi 密碼
- scanner token
- Supabase key
- `.env.local`
- `config.h`
