import React from "react";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { ImportForm } from "@/components/ImportForm";
import { isAdminSecretConfigured, isPageAdminAuthorized } from "@/lib/pageAuth";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const isAuthorized = await isPageAdminAuthorized();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5">
        <h1 className="text-xl font-semibold tracking-normal text-zinc-950">匯入清單</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {isAuthorized
            ? "準備上傳 Apple 裝置清單 CSV；正式寫入需走伺服器端受保護流程。"
            : "登入後才能使用匯入介面。"}
        </p>
      </div>
      {isAuthorized ? <ImportForm /> : <AdminLoginPanel isConfigured={isAdminSecretConfigured()} />}
    </main>
  );
}
