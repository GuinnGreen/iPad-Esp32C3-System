#!/usr/bin/env node

const requiredEnv = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ADMIN_SHARED_SECRET",
  "SCANNER_TOKEN_PEPPER"
];

let failed = false;

for (const name of requiredEnv) {
  if (process.env[name]) {
    console.log(`OK ${name}`);
  } else {
    console.log(`MISSING ${name}`);
    failed = true;
  }
}

if (failed) {
  console.log("");
  console.log("請執行 npm run setup:teacher，讓 AI/CLI 協助設定 Vercel production secrets。");
  process.exitCode = 1;
}
