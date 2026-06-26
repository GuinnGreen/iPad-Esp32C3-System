import React from "react";
import { CartStatusTable } from "@/components/CartStatusTable";
import { getAdminCarts, type AdminCart, type AdminDataSupabase } from "@/lib/adminData";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type PageState =
  | { kind: "ready"; carts: AdminCart[] }
  | { kind: "error"; title: string; message: string };

export default async function DashboardPage() {
  const state = await loadCarts();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-normal text-zinc-950">充電車總覽</h1>
          <p className="mt-1 text-sm text-zinc-600">檢視每台充電車的 iPad 數量與掃描器回報狀態。</p>
        </div>
      </div>

      {state.kind === "ready" ? (
        <CartStatusTable carts={state.carts} />
      ) : (
        <ConfigMessage title={state.title} message={state.message} />
      )}
    </main>
  );
}

async function loadCarts(): Promise<PageState> {
  try {
    const supabase = createServiceSupabaseClient() as unknown as AdminDataSupabase;
    const { carts } = await getAdminCarts(supabase);
    return { kind: "ready", carts };
  } catch (error) {
    return toPageError(error, "無法載入充電車資料");
  }
}

function toPageError(error: unknown, title: string): PageState {
  return {
    kind: "error",
    title,
    message: error instanceof Error ? error.message : "伺服器設定或資料庫連線尚未完成。"
  };
}

function ConfigMessage({ title, message }: { title: string; message: string }) {
  return (
    <div className="border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </div>
  );
}
