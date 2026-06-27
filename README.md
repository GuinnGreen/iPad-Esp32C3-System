# iPad ESP32 BLE Inventory

學校 iPad 充電車盤點系統。一般老師不需要懂程式，建議請 Claude Code、Codex 或其他可操作終端機的 AI 依照本專案的 `AGENTS.md` 協助安裝。

## 老師請從這裡開始

1. 準備帳號：GitHub、Vercel、Supabase。
2. 準備 Jamf Pro 匯出的 iPad 裝置清單 CSV。
3. 把下面這段話貼給 AI：

```text
請幫我安裝這個 iPad 盤點系統。請先閱讀 AGENTS.md，優先使用 npm run setup:teacher 透過 Vercel CLI 與 Supabase CLI 代辦部署。我沒有程式經驗，請一次只叫我做一件事；帳號密碼只讓我在官方登入頁輸入，不要要求我手動建立環境變數或找 Supabase Project URL。
```

AI 會代辦部署、設定 Vercel、套用 Supabase 資料庫、產生系統密鑰。老師只需要登入官方網站、確認授權、上傳 Jamf CSV、設定 ESP32 Wi-Fi。

詳細說明：

- [AI 協助安裝](docs/ai-assisted-install.md)
- [老師手動備援流程](docs/teacher-setup.md)

## AI / 資訊老師快速指令

```bash
npm install
npm run setup:teacher
npm run verify
```

輔助指令：

```bash
npm run doctor
npm run jamf:sample
```

## Jamf Pro 匯入

系統支援 Jamf Pro inventory CSV。匯入至少需要裝置名稱、Username、序號、UDID、Wi-Fi MAC、Bluetooth MAC、OS 版本、最後盤點時間。

Username 規則：

- `01_學生01` 到 `17_學生xx` 會歸入 `CART-01` 到 `CART-17`。
- `教師_01` 到 `教師_17` 會歸入對應車號的教師機。
- 其他 Username 會匯入為特殊設備，不列入必盤清單。

## ESP32 Wi-Fi

主流程使用 ESP32 網頁設定模式：第一次開機時連上 `iPad-Inventory-Setup` 熱點，在設定頁填入學校 Wi-Fi、系統網址、scanner id、scanner token。

`firmware/esp32-c3-scanner/config.example.h` 只給進階批次燒錄使用。不要提交真實 Wi-Fi 密碼或 scanner token。

## 安全提醒

不要把以下內容放進 GitHub：

- `.env.local`
- ESP32 `config.h`
- Vercel / Supabase secret
- Wi-Fi 密碼
- scanner token

BLE-only 掃描結果只代表 suspected evidence，不能當成 confirmed inventory。
