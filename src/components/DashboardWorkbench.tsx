"use client";

import React, { useMemo, useState, useTransition } from "react";

import type { DashboardCartDetail, DashboardSummary } from "@/lib/dashboardData";
import { DataTableShell, GlassPanel, MetricCard, PageHeader, PrimaryButton, StatusBadge } from "@/components/ui";

type DashboardWorkbenchProps = {
  initialSummary: DashboardSummary;
  initialDetail: DashboardCartDetail | null;
};

type Notice = {
  tone: "success" | "error";
  message: string;
} | null;

export function DashboardWorkbench({ initialSummary, initialDetail }: DashboardWorkbenchProps) {
  const [summary, setSummary] = useState(initialSummary);
  const [detail, setDetail] = useState(initialDetail);
  const [selectedCartCode, setSelectedCartCode] = useState(initialDetail?.cart.cart_code ?? summary.carts[0]?.cart_code ?? "CART-01");
  const [notice, setNotice] = useState<Notice>(null);
  const [isPending, startTransition] = useTransition();

  const selectedCart = useMemo(
    () => summary.carts.find((cart) => cart.cart_code === selectedCartCode) ?? summary.carts[0] ?? null,
    [selectedCartCode, summary.carts]
  );

  async function refreshSummary(nextCartCode = selectedCartCode): Promise<void> {
    const [summaryResponse, detailResponse] = await Promise.all([
      fetch("/api/admin/dashboard-summary", { cache: "no-store" }),
      fetch(`/api/admin/cart-detail?cart_code=${encodeURIComponent(nextCartCode)}`, { cache: "no-store" })
    ]);
    if (!summaryResponse.ok || !detailResponse.ok) {
      throw new Error("refresh failed");
    }

    setSummary((await summaryResponse.json()) as DashboardSummary);
    setDetail((await detailResponse.json()) as DashboardCartDetail);
  }

  function selectCart(cartCode: string): void {
    setSelectedCartCode(cartCode);
    setNotice(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/cart-detail?cart_code=${encodeURIComponent(cartCode)}`, {
          cache: "no-store"
        });
        if (!response.ok) {
          throw new Error("detail failed");
        }
        setDetail((await response.json()) as DashboardCartDetail);
      } catch {
        setNotice({ tone: "error", message: "無法載入充電車詳情。" });
      }
    });
  }

  function recalculate(): void {
    setNotice(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/recalculate-cart-status", { method: "POST" });
        if (!response.ok) {
          throw new Error("recalculate failed");
        }
        await refreshSummary(selectedCartCode);
        setNotice({ tone: "success", message: "狀態已重新計算。" });
      } catch {
        setNotice({ tone: "error", message: "重新計算失敗，請稍後再試。" });
      }
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="充電車總覽"
        description="掌握每台充電車的 iPad 盤點狀態、掃描器回報與最近 BLE 觀測。"
        action={
          <PrimaryButton type="button" onClick={recalculate} disabled={isPending}>
            <RefreshIcon />
            {isPending ? "處理中" : "重新計算"}
          </PrimaryButton>
        }
      />

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="充電車" value={`${summary.metrics.cartCount} 台`} tone="stone" />
        <MetricCard label="iPad 總數" value={`${summary.metrics.ipadCount} 台`} tone="mist" />
        <MetricCard label="掃描器上線" value={`${summary.metrics.scannerOnlineCount} 台`} tone="sage" />
        <MetricCard label="未連線" value={`${summary.metrics.scannerOfflineCount} 台`} tone="rose" />
        <MetricCard
          label="最近重算"
          value={formatTime(summary.metrics.lastCalculatedAt)}
          detail={`${summary.metrics.suspectedMissingCount} 台疑似缺少`}
          tone={summary.metrics.suspectedMissingCount > 0 ? "amber" : "sage"}
        />
      </section>

      {notice ? (
        <GlassPanel className={notice.tone === "success" ? "p-4 text-sage-800" : "p-4 text-rose-800"}>
          <p className="text-sm font-semibold">{notice.message}</p>
        </GlassPanel>
      ) : null}

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,0.75fr)]">
        <CartWorkbenchTable carts={summary.carts} selectedCartCode={selectedCart?.cart_code ?? ""} onSelect={selectCart} />
        <CartDetailPanel detail={detail} selectedCart={selectedCart} />
      </section>
    </div>
  );
}

function CartWorkbenchTable({
  carts,
  selectedCartCode,
  onSelect
}: {
  carts: DashboardSummary["carts"];
  selectedCartCode: string;
  onSelect: (cartCode: string) => void;
}) {
  return (
    <DataTableShell>
      <table className="admin-table min-w-[920px]">
        <thead>
          <tr>
            <th>車號</th>
            <th className="text-right">應到</th>
            <th className="text-right">疑似在車</th>
            <th className="text-right">疑似缺少</th>
            <th>掃描器</th>
            <th>最後回報</th>
            <th>狀態</th>
          </tr>
        </thead>
        <tbody>
          {carts.map((cart) => (
            <tr
              key={cart.id}
              className={[
                "cursor-pointer transition hover:bg-white/50",
                cart.cart_code === selectedCartCode ? "bg-white/65" : ""
              ].join(" ")}
              onClick={() => onSelect(cart.cart_code)}
            >
              <td className="font-mono font-semibold text-stone-950">{cart.cart_code}</td>
              <td className="text-right text-stone-700">{cart.expected_count}</td>
              <td className="text-right text-sage-800">{cart.likely_present_count}</td>
              <td className="text-right text-rose-700">{cart.suspected_missing_count}</td>
              <td>
                {cart.scanner ? (
                  <div className="grid gap-0.5">
                    <span className="font-medium text-stone-900">{cart.scanner.scanner_code}</span>
                    <span className="text-xs text-stone-500">{cart.scanner.name}</span>
                  </div>
                ) : (
                  <span className="text-stone-400">未註冊</span>
                )}
              </td>
              <td className="whitespace-nowrap text-stone-600">{formatDateTime(cart.scanner?.last_seen_at)}</td>
              <td>
                <StatusBadge tone={statusTone(cart.status)}>{formatStatus(cart.status, cart.scanner_online)}</StatusBadge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTableShell>
  );
}

function CartDetailPanel({
  detail,
  selectedCart
}: {
  detail: DashboardCartDetail | null;
  selectedCart: DashboardSummary["carts"][number] | null;
}) {
  if (!selectedCart) {
    return (
      <GlassPanel className="p-5">
        <p className="text-sm text-stone-500">目前沒有充電車資料。</p>
      </GlassPanel>
    );
  }

  return (
    <GlassPanel className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-semibold text-mist-700">{selectedCart.cart_code}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-normal text-stone-950">{selectedCart.name}</h2>
        </div>
        <StatusBadge tone={statusTone(selectedCart.status)}>{formatStatus(selectedCart.status, selectedCart.scanner_online)}</StatusBadge>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <MiniStat label="應到" value={selectedCart.expected_count} />
        <MiniStat label="在車" value={selectedCart.likely_present_count} />
        <MiniStat label="缺少" value={selectedCart.suspected_missing_count} />
      </div>

      <div className="mt-5 border-t border-white/70 pt-5">
        <p className="text-xs font-semibold text-stone-500">掃描器</p>
        {detail?.scanner ? (
          <div className="mt-2 rounded-2xl border border-white/70 bg-white/45 p-3">
            <p className="font-medium text-stone-900">{detail.scanner.scanner_code}</p>
            <p className="mt-1 text-xs text-stone-500">最後回報 {formatDateTime(detail.scanner.last_seen_at)}</p>
            <p className="mt-1 text-xs text-stone-500">韌體 {detail.scanner.firmware_version ?? "未知"}</p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-stone-500">尚未註冊掃描器。</p>
        )}
      </div>

      <div className="mt-5 border-t border-white/70 pt-5">
        <p className="text-xs font-semibold text-stone-500">最近 BLE 觀測</p>
        <div className="mt-3 space-y-2">
          {(detail?.recentObservations ?? []).length === 0 ? (
            <p className="rounded-2xl border border-white/70 bg-white/35 p-3 text-sm text-stone-500">尚無觀測資料。</p>
          ) : (
            detail!.recentObservations.slice(0, 5).map((observation) => (
              <div key={observation.id} className="rounded-2xl border border-white/70 bg-white/45 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-stone-900">{observation.ble_name ?? "未命名 BLE"}</p>
                    <p className="mt-0.5 font-mono text-xs text-stone-500">{observation.ble_address ?? "無位址"}</p>
                  </div>
                  <StatusBadge tone={observation.match_method === "display_name" ? "online" : "muted"}>
                    {observation.match_method === "display_name" ? "matched" : "unknown"}
                  </StatusBadge>
                </div>
                <p className="mt-2 text-xs text-stone-500">
                  RSSI {observation.rssi} · {formatDateTime(observation.received_at)}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </GlassPanel>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/40 px-3 py-2">
      <p className="text-xs text-stone-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-stone-950">{value}</p>
    </div>
  );
}

function RefreshIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 11a8 8 0 0 0-14.2-5" />
      <path d="M4 5v6h6" />
      <path d="M4 13a8 8 0 0 0 14.2 5" />
      <path d="M20 19v-6h-6" />
    </svg>
  );
}

function statusTone(status: string): "normal" | "warning" | "offline" | "muted" {
  if (status === "normal") return "normal";
  if (status === "warning") return "warning";
  if (status === "offline") return "offline";
  return "muted";
}

function formatStatus(status: string, scannerOnline: boolean): string {
  if (!scannerOnline) return "離線";
  if (status === "normal") return "正常";
  if (status === "warning") return "警示";
  return "未知";
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "尚無資料";
  const parts = taipeiDateParts(value);
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
}

function formatTime(value: string | null): string {
  if (!value) return "尚無";
  const parts = taipeiDateParts(value);
  return `${parts.hour}:${parts.minute}`;
}

function taipeiDateParts(value: string): { year: string; month: string; day: string; hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(new Date(value));
  const partMap = new Map(parts.map((part) => [part.type, part.value]));
  return {
    year: partMap.get("year") ?? "0000",
    month: partMap.get("month") ?? "00",
    day: partMap.get("day") ?? "00",
    hour: partMap.get("hour") ?? "00",
    minute: partMap.get("minute") ?? "00"
  };
}
