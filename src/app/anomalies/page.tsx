import React from "react";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { AnomalyTable } from "@/components/AnomalyTable";
import { GlassPanel, PageHeader } from "@/components/ui";
import { getAdminAnomalies, type AdminAnomaly, type AdminDataSupabase } from "@/lib/adminData";
import { adminPageDataErrorMessage, logAdminPageError } from "@/lib/adminPageError";
import { isAdminSecretConfigured, isPageAdminAuthorized } from "@/lib/pageAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type PageState =
  | { kind: "ready"; anomalies: AdminAnomaly[] }
  | { kind: "error"; title: string; message: string };

export default async function AnomaliesPage() {
  const isAuthorized = await isPageAdminAuthorized();
  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <PageHeader title="異常清單" description="登入後檢視疑似缺少與非預期設備統計。" />
        <AdminLoginPanel isConfigured={isAdminSecretConfigured()} />
      </main>
    );
  }

  const state = await loadAnomalies();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader title="異常清單" description="列出最近非正常狀態快照，包含疑似缺少與非預期設備統計。" />

      {state.kind === "ready" ? (
        <AnomalyTable anomalies={state.anomalies} />
      ) : (
        <ConfigMessage title={state.title} message={state.message} />
      )}
    </main>
  );
}

async function loadAnomalies(): Promise<PageState> {
  try {
    const supabase = createServiceSupabaseClient() as unknown as AdminDataSupabase;
    const { anomalies } = await getAdminAnomalies(supabase);
    return { kind: "ready", anomalies };
  } catch (error) {
    logAdminPageError(error);

    return {
      kind: "error",
      title: "無法載入異常資料",
      message: adminPageDataErrorMessage
    };
  }
}

function ConfigMessage({ title, message }: { title: string; message: string }) {
  return (
    <GlassPanel className="p-4 text-sm text-amber-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </GlassPanel>
  );
}
