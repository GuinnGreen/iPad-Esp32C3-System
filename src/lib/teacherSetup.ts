import { randomBytes } from "node:crypto";

export type TeacherSetupPlan = {
  teacherSteps: string[];
  cliCommands: string[];
  aiResponsibilities: string[];
};

export type TeacherSetupOptions = {
  schoolName: string;
};

export type GeneratedSetupSecrets = {
  adminSharedSecret: string;
  scannerTokenPepper: string;
};

export function buildTeacherSetupPlan(options: TeacherSetupOptions): TeacherSetupPlan {
  return {
    teacherSteps: [
      "登入 GitHub、Vercel、Supabase。",
      "確認 Vercel 與 Supabase 的官方授權畫面。",
      `選擇或建立學校專案：${options.schoolName}。`,
      "上傳 Jamf Pro 匯出的裝置清單 CSV。",
      "用 ESP32 設定網頁填入學校 Wi-Fi 與掃描器代碼。"
    ],
    cliCommands: [
      "vercel login",
      "vercel link",
      "supabase login",
      "supabase link",
      "supabase db push",
      "vercel deploy --prod"
    ],
    aiResponsibilities: [
      "代跑 CLI 指令並解讀錯誤。",
      "產生 secrets 並寫入 Vercel，不顯示完整內容。",
      "確認 Supabase migrations 已套用。",
      "確認部署網址可開啟。",
      "提醒老師密碼只輸入官方登入頁。"
    ]
  };
}

export function createGeneratedSecrets(): GeneratedSetupSecrets {
  return {
    adminSharedSecret: randomSecret(),
    scannerTokenPepper: randomSecret()
  };
}

export function maskSecret(value: string): string {
  if (value.length < 8) {
    return "*".repeat(value.length);
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function randomSecret(): string {
  return randomBytes(24).toString("hex");
}
