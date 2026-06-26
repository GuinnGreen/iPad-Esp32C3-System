import React from "react";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { DashboardWorkbench } from "@/components/DashboardWorkbench";
import { GlassPanel, PageHeader } from "@/components/ui";
import { adminPageDataErrorMessage, logAdminPageError } from "@/lib/adminPageError";
import {
  getDashboardCartDetail,
  getDashboardSummary,
  type DashboardCartDetail,
  type DashboardDataSupabase,
  type DashboardSummary
} from "@/lib/dashboardData";
import { isAdminSecretConfigured, isPageAdminAuthorized } from "@/lib/pageAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type PageState =
  | { kind: "ready"; summary: DashboardSummary; detail: DashboardCartDetail | null }
  | { kind: "error"; title: string; message: string };

export default async function DashboardPage() {
  const isAuthorized = await isPageAdminAuthorized();
  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <PageHeader title="充電車總覽" description="登入後檢視每台充電車的 iPad 數量、掃描器回報與 BLE 盤點狀態。" />
        <AdminLoginPanel isConfigured={isAdminSecretConfigured()} />
      </main>
    );
  }

  const state = await loadCarts();

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {state.kind === "ready" ? (
        <DashboardWorkbench initialSummary={state.summary} initialDetail={state.detail} />
      ) : (
        <ConfigMessage title={state.title} message={state.message} />
      )}
    </main>
  );
}

async function loadCarts(): Promise<PageState> {
  try {
    const supabase = createServiceSupabaseClient() as unknown as DashboardDataSupabase;
    const summary = await getDashboardSummary(supabase);
    const defaultCart = summary.carts.find((cart) => cart.cart_code === "CART-01") ?? summary.carts[0] ?? null;
    const detail = defaultCart ? await getDashboardCartDetail(supabase, defaultCart.cart_code) : null;
    return { kind: "ready", summary, detail };
  } catch (error) {
    return toPageError(error, "無法載入充電車資料");
  }
}

function toPageError(error: unknown, title: string): PageState {
  logAdminPageError(error);

  return {
    kind: "error",
    title,
    message: adminPageDataErrorMessage
  };
}

function ConfigMessage({ title, message }: { title: string; message: string }) {
  return (
    <GlassPanel className="p-4 text-sm text-amber-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </GlassPanel>
  );
}
