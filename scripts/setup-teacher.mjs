#!/usr/bin/env node
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const rl = createInterface({ input, output });

const envNames = {
  supabaseUrl: "NEXT_PUBLIC_SUPABASE_URL",
  serviceRoleKey: "SUPABASE_SERVICE_ROLE_KEY",
  adminSecret: "ADMIN_SHARED_SECRET",
  scannerPepper: "SCANNER_TOKEN_PEPPER"
};

async function main() {
  console.log("iPad 盤點系統教師安裝助手");
  console.log("這個流程會用 Vercel CLI 與 Supabase CLI 代辦部署。");
  console.log("老師只需要在官方登入頁登入，密碼不要貼到終端機或 AI 對話。");
  console.log("");

  const schoolName = await ask("學校名稱（用來命名專案，可直接按 Enter 跳過）：");
  const dryRun = process.argv.includes("--dry-run");

  checkLocalPrerequisites();

  console.log("");
  console.log("接下來會要求登入 Vercel 與 Supabase。請只在官方瀏覽器頁面輸入帳號密碼。");
  await confirm("準備好後按 Enter 繼續。");

  runCli(["vercel", "login"], { dryRun });
  runCli(["vercel", "link"], { dryRun });
  runCli(["supabase", "login"], { dryRun });
  runCli(["supabase", "link"], { dryRun });
  runCli(["supabase", "db", "push"], { dryRun });

  const supabaseUrl = await askSecretLike(
    "請由 AI/CLI 從 Supabase 取得 Project URL 後貼上；老師不用知道環境變數名稱："
  );
  const serviceRoleKey = await askSecretLike(
    "請由 AI/CLI 從 Supabase 取得 service role key 後貼上；不要貼到 GitHub："
  );
  const adminSecret = randomSecret();
  const scannerPepper = randomSecret();

  console.log("");
  console.log("已自動產生系統管理密鑰與掃描器 pepper。");
  console.log(`管理密鑰摘要：${maskSecret(adminSecret)}`);
  console.log(`掃描器 pepper 摘要：${maskSecret(scannerPepper)}`);

  await addVercelEnv(envNames.supabaseUrl, supabaseUrl, "Supabase 專案網址", dryRun);
  await addVercelEnv(envNames.serviceRoleKey, serviceRoleKey, "Supabase 伺服器授權", dryRun);
  await addVercelEnv(envNames.adminSecret, adminSecret, "後台登入保護", dryRun);
  await addVercelEnv(envNames.scannerPepper, scannerPepper, "掃描器安全保護", dryRun);

  runCli(["vercel", "deploy", "--prod"], { dryRun });

  console.log("");
  console.log("安裝流程完成。下一步：登入網站後台，上傳 Jamf Pro 匯出的裝置清單 CSV。");
  if (schoolName.trim()) {
    console.log(`學校專案：${schoolName.trim()}`);
  }
  console.log("ESP32 第一次開機請使用網頁設定模式填入學校 Wi-Fi 與 scanner token。");
}

function checkLocalPrerequisites() {
  const checks = [
    ["node", "--version"],
    ["npm", "--version"],
    ["vercel", "--version"],
    ["supabase", "--version"]
  ];

  for (const command of checks) {
    const result = spawnSync(command[0], command.slice(1), { encoding: "utf8" });
    if (result.status !== 0) {
      throw new Error(
        `找不到 ${command[0]} CLI。請先請 AI 協助安裝，或改用 docs/teacher-setup.md 的備援流程。`
      );
    }
  }

  if (!existsSync("supabase/migrations/0001_initial_schema.sql")) {
    throw new Error("找不到 Supabase migration 檔案，請確認是在專案根目錄執行。");
  }
}

async function addVercelEnv(name, value, label, dryRun) {
  if (dryRun) {
    console.log(`[dry-run] 寫入 Vercel production 設定：${label} (${maskSecret(value)})`);
    return;
  }

  const result = spawnSync("vercel", ["env", "add", name, "production"], {
    input: `${value}\n`,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"]
  });

  if (result.status !== 0) {
    const message = result.stderr || result.stdout || "Vercel production 設定寫入失敗";
    throw new Error(`${label} 寫入失敗：${message.trim()}`);
  }

  console.log(`已寫入 Vercel production 設定：${label} (${maskSecret(value)})`);
}

function runCli(command, options) {
  if (options.dryRun) {
    console.log(`[dry-run] ${command.join(" ")}`);
    return;
  }

  const result = spawnSync(command[0], command.slice(1), { stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${command.join(" ")} 執行失敗，請把錯誤訊息交給 AI 協助處理。`);
  }
}

async function ask(prompt) {
  return rl.question(`${prompt} `);
}

async function askSecretLike(prompt) {
  const value = await ask(prompt);
  if (!value.trim()) {
    throw new Error("必要值不可空白。請讓 AI 協助重新取得後再執行。");
  }

  return value.trim();
}

async function confirm(prompt) {
  await ask(prompt);
}

function randomSecret() {
  return randomBytes(24).toString("hex");
}

function maskSecret(value) {
  if (value.length < 8) {
    return "*".repeat(value.length);
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

main()
  .catch((error) => {
    console.error("");
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(() => {
    rl.close();
  });
