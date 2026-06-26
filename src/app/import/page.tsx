import React from "react";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { ImportForm } from "@/components/ImportForm";
import { PageHeader } from "@/components/ui";
import { isAdminSecretConfigured, isPageAdminAuthorized } from "@/lib/pageAuth";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const isAuthorized = await isPageAdminAuthorized();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader
        title="匯入清單"
        description={
          isAuthorized
            ? "準備上傳 Apple 裝置清單 CSV；正式寫入需走伺服器端受保護流程。"
            : "登入後才能使用匯入介面。"
        }
      />
      {isAuthorized ? <ImportForm /> : <AdminLoginPanel isConfigured={isAdminSecretConfigured()} />}
    </main>
  );
}
