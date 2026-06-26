import React from "react";
import { AnomalyTable } from "@/components/AnomalyTable";
import { getAdminAnomalies, type AdminAnomaly, type AdminDataSupabase } from "@/lib/adminData";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type PageState =
  | { kind: "ready"; anomalies: AdminAnomaly[] }
  | { kind: "error"; title: string; message: string };

export default async function AnomaliesPage() {
  const state = await loadAnomalies();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5">
        <h1 className="text-xl font-semibold tracking-normal text-zinc-950">異常清單</h1>
        <p className="mt-1 text-sm text-zinc-600">列出最近非正常狀態快照，包含疑似缺少與非預期設備統計。</p>
      </div>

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
    return {
      kind: "error",
      title: "無法載入異常資料",
      message: error instanceof Error ? error.message : "伺服器設定或資料庫連線尚未完成。"
    };
  }
}

function ConfigMessage({ title, message }: { title: string; message: string }) {
  return (
    <div className="border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </div>
  );
}
