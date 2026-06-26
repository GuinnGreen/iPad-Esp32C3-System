import React from "react";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { IpadSearch } from "@/components/IpadSearch";
import { GlassPanel, PageHeader } from "@/components/ui";
import { getAdminIpads, type AdminDataSupabase, type AdminIpad } from "@/lib/adminData";
import { adminPageDataErrorMessage, logAdminPageError } from "@/lib/adminPageError";
import { isAdminSecretConfigured, isPageAdminAuthorized } from "@/lib/pageAuth";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type IpadsPageProps = {
  searchParams?: Promise<{
    q?: string | string[];
  }>;
};

type PageState =
  | { kind: "ready"; ipads: AdminIpad[] }
  | { kind: "error"; title: string; message: string };

export default async function IpadsPage({ searchParams }: IpadsPageProps) {
  const params = await searchParams;
  const query = getSingleParam(params?.q);
  const isAuthorized = await isPageAdminAuthorized();
  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <PageHeader title="搜尋 iPad" description="登入後依名稱、Username、序號或 UDID 搜尋設備。" />
        <AdminLoginPanel isConfigured={isAdminSecretConfigured()} />
      </main>
    );
  }

  const state = await loadIpads(query);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHeader title="搜尋 iPad" description="依名稱、Username、序號或 UDID 搜尋設備，最多顯示 50 筆。" />

      {state.kind === "ready" ? (
        <IpadSearch query={query} ipads={state.ipads} />
      ) : (
        <div className="space-y-4">
          <IpadSearch query={query} ipads={[]} />
          <ConfigMessage title={state.title} message={state.message} />
        </div>
      )}
    </main>
  );
}

async function loadIpads(query: string): Promise<PageState> {
  try {
    const supabase = createServiceSupabaseClient() as unknown as AdminDataSupabase;
    const { ipads } = await getAdminIpads(supabase, query);
    return { kind: "ready", ipads };
  } catch (error) {
    logAdminPageError(error);

    return {
      kind: "error",
      title: "無法載入 iPad 資料",
      message: adminPageDataErrorMessage
    };
  }
}

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

function ConfigMessage({ title, message }: { title: string; message: string }) {
  return (
    <GlassPanel className="p-4 text-sm text-amber-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </GlassPanel>
  );
}
