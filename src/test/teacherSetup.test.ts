import { describe, expect, it } from "vitest";

import {
  buildTeacherSetupPlan,
  createGeneratedSecrets,
  maskSecret
} from "../lib/teacherSetup";

describe("teacher setup helpers", () => {
  it("builds a CLI setup plan that keeps environment variable names away from teachers", () => {
    const plan = buildTeacherSetupPlan({ schoolName: "Example Elementary" });

    expect(plan.teacherSteps).toEqual([
      "登入 GitHub、Vercel、Supabase。",
      "確認 Vercel 與 Supabase 的官方授權畫面。",
      "選擇或建立學校專案：Example Elementary。",
      "上傳 Jamf Pro 匯出的裝置清單 CSV。",
      "用 ESP32 設定網頁填入學校 Wi-Fi 與掃描器代碼。"
    ]);
    expect(plan.cliCommands).toEqual([
      "vercel login",
      "vercel link",
      "supabase login",
      "supabase link",
      "supabase db push",
      "vercel deploy --prod"
    ]);
    expect(plan.teacherSteps.join("\n")).not.toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(plan.teacherSteps.join("\n")).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("masks generated secrets before showing setup summaries", () => {
    expect(maskSecret("1234567890abcdef")).toBe("1234...cdef");
    expect(maskSecret("short")).toBe("*****");
  });

  it("generates different high-entropy setup secrets", () => {
    const first = createGeneratedSecrets();
    const second = createGeneratedSecrets();

    expect(first.adminSharedSecret).toHaveLength(48);
    expect(first.scannerTokenPepper).toHaveLength(48);
    expect(first).not.toEqual(second);
  });
});
