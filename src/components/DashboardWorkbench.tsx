"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";

import type { DashboardCartDetail, DashboardSummary } from "@/lib/dashboardData";
import {
  getDashboardStageTransform,
  getIpadSlotLabel,
  sortIpadSlots,
  type DashboardViewMode
} from "@/lib/dashboardPresentation";
import { GlassPanel, MetricCard, PageHeader, PrimaryButton, StatusBadge } from "@/components/ui";

type DashboardWorkbenchProps = {
  initialSummary: DashboardSummary;
  initialDetail: DashboardCartDetail | null;
};

type Notice = {
  tone: "success" | "error";
  message: string;
} | null;

type DetailTab = "ipads" | "ble";
type IpadFilter = "all" | "missing" | "present" | "teacher" | "student";

export function DashboardWorkbench({ initialSummary, initialDetail }: DashboardWorkbenchProps) {
  const [summary, setSummary] = useState(initialSummary);
  const [detail, setDetail] = useState(initialDetail);
  const [selectedCartCode, setSelectedCartCode] = useState(initialDetail?.cart.cart_code ?? summary.carts[0]?.cart_code ?? "CART-01");
  const [selectedIpadId, setSelectedIpadId] = useState<string | null>(initialDetail?.ipadStatuses[0]?.id ?? null);
  const [viewMode, setViewMode] = useState<DashboardViewMode>("overview");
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
        const nextDetail = (await response.json()) as DashboardCartDetail;
        setDetail(nextDetail);
        setSelectedIpadId(nextDetail.ipadStatuses[0]?.id ?? null);
        setViewMode("detail");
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

      <DashboardStage viewMode={viewMode}>
        <CartStatusWall carts={summary.carts} selectedCartCode={selectedCart?.cart_code ?? ""} onSelect={selectCart} />
        <CartDetailPanel
          detail={detail}
          selectedCart={selectedCart}
          selectedIpadId={selectedIpadId}
          onBack={() => setViewMode("overview")}
          onSelectIpad={setSelectedIpadId}
        />
      </DashboardStage>
    </div>
  );
}

function DashboardStage({
  viewMode,
  children
}: React.PropsWithChildren<{
  viewMode: DashboardViewMode;
}>) {
  const stageRef = useRef<HTMLElement | null>(null);
  const didMountRef = useRef(false);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stageRef.current?.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion ? "auto" : "smooth"
    });
  }, [viewMode]);

  return (
    <section ref={stageRef} className="scroll-mt-20 overflow-hidden">
      <div
        className="grid w-[200%] grid-cols-2 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ transform: getDashboardStageTransform(viewMode) }}
      >
        {React.Children.map(children, (child) => (
          <div className="w-full min-w-0 pr-0">{child}</div>
        ))}
      </div>
    </section>
  );
}

function CartStatusWall({
  carts,
  selectedCartCode,
  onSelect
}: {
  carts: DashboardSummary["carts"];
  selectedCartCode: string;
  onSelect: (cartCode: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 2xl:grid-cols-5">
      {carts.map((cart) => {
        const selected = cart.cart_code === selectedCartCode;
        const presentRatio = cart.expected_count > 0 ? Math.round((cart.likely_present_count / cart.expected_count) * 100) : 0;
        return (
          <button
            key={cart.id}
            type="button"
            onClick={() => onSelect(cart.cart_code)}
            className={[
              "group overflow-hidden rounded-[22px] border p-3 text-left shadow-sm transition sm:p-4",
              "bg-white/48 backdrop-blur-xl hover:-translate-y-0.5 hover:bg-white/68 hover:shadow-lg hover:shadow-stone-900/10",
              selected ? "border-stone-900/20 ring-2 ring-stone-900/10" : "border-white/70"
            ].join(" ")}
          >
            <div className={["mb-3 h-1.5 rounded-full", cartStatusBarClass(cart)].join(" ")} />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-sm font-bold text-stone-950">{cart.cart_code}</p>
                <p className="mt-1 text-xs text-stone-500">{cart.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={["h-2.5 w-2.5 rounded-full", cart.scanner_online ? "bg-sage-500" : "bg-stone-300"].join(" ")} />
                <ChevronRightIcon />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2">
              <CartCardMetric label="應到" value={cart.expected_count} />
              <CartCardMetric label="缺少" value={cart.suspected_missing_count} tone="rose" />
              <CartCardMetric label="未知" value={cart.unexpected_count} tone="amber" />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>疑似在車</span>
                <span>{presentRatio}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/70">
                <div className="h-full rounded-full bg-sage-500/70" style={{ width: `${presentRatio}%` }} />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/70 pt-3">
              <span className="truncate text-xs text-stone-500">
                {cart.scanner ? (cart.scanner_online ? "掃描器在線" : "掃描器離線") : "未註冊掃描器"}
              </span>
              <span className="whitespace-nowrap text-xs font-medium text-stone-600">{formatTime(cart.scanner?.last_seen_at ?? null)}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function CartDetailPanel({
  detail,
  selectedCart,
  selectedIpadId,
  onBack,
  onSelectIpad
}: {
  detail: DashboardCartDetail | null;
  selectedCart: DashboardSummary["carts"][number] | null;
  selectedIpadId: string | null;
  onBack: () => void;
  onSelectIpad: (ipadId: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>("ipads");
  const [ipadFilter, setIpadFilter] = useState<IpadFilter>("missing");
  const ipadStatuses = useMemo(() => sortIpadSlots(detail?.ipadStatuses ?? []), [detail?.ipadStatuses]);
  const filteredIpads = useMemo(
    () =>
      ipadStatuses.filter((ipad) => {
        if (ipadFilter === "missing") return ipad.status === "suspected_missing";
        if (ipadFilter === "present") return ipad.status === "suspected_present";
        if (ipadFilter === "teacher") return ipad.role === "teacher";
        if (ipadFilter === "student") return ipad.role === "student";
        return true;
      }),
    [ipadFilter, ipadStatuses]
  );
  const filterCounts = useMemo(
    () => ({
      all: ipadStatuses.length,
      missing: ipadStatuses.filter((ipad) => ipad.status === "suspected_missing").length,
      present: ipadStatuses.filter((ipad) => ipad.status === "suspected_present").length,
      teacher: ipadStatuses.filter((ipad) => ipad.role === "teacher").length,
      student: ipadStatuses.filter((ipad) => ipad.role === "student").length
    }),
    [ipadStatuses]
  );
  const unknownObservationCount = (detail?.recentObservations ?? []).filter(
    (observation) => observation.matched_ipad === null
  ).length;
  const selectedIpad = ipadStatuses.find((ipad) => ipad.id === selectedIpadId) ?? ipadStatuses[0] ?? null;

  useEffect(() => {
    if (filteredIpads.length === 0) return;
    if (selectedIpadId && filteredIpads.some((ipad) => ipad.id === selectedIpadId)) return;
    onSelectIpad(filteredIpads[0].id);
  }, [filteredIpads, onSelectIpad, selectedIpadId]);

  if (!selectedCart) {
    return (
      <GlassPanel className="p-5">
        <p className="text-sm text-stone-500">目前沒有充電車資料。</p>
      </GlassPanel>
    );
  }

  return (
    <GlassPanel className="overflow-hidden p-5">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/45 px-3 py-2 text-sm font-semibold text-stone-700 transition hover:bg-white/75 hover:text-stone-950 focus:outline-none focus:ring-2 focus:ring-sage-500/30"
      >
        <BackIcon />
        充電車
      </button>

      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="font-mono text-xs font-semibold text-mist-700">{selectedCart.cart_code}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-normal text-stone-950">{selectedCart.name}</h2>
          <p className="mt-2 text-sm text-stone-500">
            以充電車艙位檢視每台 iPad 的疑似狀態，未知 BLE 另列為訊號流。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={statusTone(selectedCart.status)}>{formatStatus(selectedCart.status, selectedCart.scanner_online)}</StatusBadge>
          <StatusBadge tone={selectedCart.scanner_online ? "online" : "muted"}>
            {selectedCart.scanner_online ? "掃描器在線" : "掃描器離線"}
          </StatusBadge>
        </div>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <MiniStat label="應到" value={selectedCart.expected_count} />
        <MiniStat label="疑似在車" value={selectedCart.likely_present_count} tone="sage" />
        <MiniStat label="疑似缺少" value={selectedCart.suspected_missing_count} tone="rose" />
        <MiniStat label="未知 BLE" value={unknownObservationCount} tone="amber" />
        <MiniStat label="明細筆數" value={ipadStatuses.length} tone="mist" />
        <div className="rounded-2xl border border-white/70 bg-white/40 px-3 py-2">
          <p className="text-xs text-stone-500">最後回報</p>
          <p className="mt-1 text-sm font-semibold text-stone-950">{formatTime(detail?.scanner?.last_seen_at ?? null)}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/70 pt-5">
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/70 bg-white/35 p-1">
              <SegmentButton active={activeTab === "ipads"} onClick={() => setActiveTab("ipads")}>
                iPad 明細
              </SegmentButton>
              <SegmentButton active={activeTab === "ble"} onClick={() => setActiveTab("ble")}>
                BLE 觀測
              </SegmentButton>
            </div>
            <div className="flex flex-wrap gap-2">
              <FilterButton active={ipadFilter === "missing"} tone="rose" onClick={() => setIpadFilter("missing")}>
                疑似缺少 {filterCounts.missing}
              </FilterButton>
              <FilterButton active={ipadFilter === "present"} tone="sage" onClick={() => setIpadFilter("present")}>
                疑似在車 {filterCounts.present}
              </FilterButton>
              <FilterButton active={ipadFilter === "teacher"} onClick={() => setIpadFilter("teacher")}>
                教師 {filterCounts.teacher}
              </FilterButton>
              <FilterButton active={ipadFilter === "student"} onClick={() => setIpadFilter("student")}>
                學生 {filterCounts.student}
              </FilterButton>
              <FilterButton active={ipadFilter === "all"} onClick={() => setIpadFilter("all")}>
                全部 {filterCounts.all}
              </FilterButton>
            </div>
          </div>

          {activeTab === "ipads" ? (
            <div className="mt-4">
              <div className="mb-3 flex flex-wrap gap-2 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50/80 px-2.5 py-1 text-sage-800">
                  <span className="h-2 w-2 rounded-full bg-sage-500" />
                  疑似在車
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/85 px-2.5 py-1 text-rose-800">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  疑似缺少
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 lg:grid-cols-8 xl:grid-cols-7 2xl:grid-cols-9">
                {filteredIpads.length === 0 ? (
                  <p className="col-span-full rounded-2xl border border-white/70 bg-white/35 p-3 text-sm text-stone-500">
                    目前沒有符合篩選條件的 iPad。
                  </p>
                ) : (
                  filteredIpads.map((ipad) => (
                    <IpadSlotTile
                      key={ipad.id}
                      ipad={ipad}
                      selected={selectedIpad?.id === ipad.id}
                      onSelect={() => onSelectIpad(ipad.id)}
                    />
                  ))
                )}
              </div>
            </div>
          ) : (
            <BleObservationList observations={detail?.recentObservations ?? []} />
          )}
        </div>

        <div className="grid gap-3 border-t border-white/70 pt-5 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
          <ScannerPanel scanner={detail?.scanner ?? null} />
          <IpadInspector ipad={selectedIpad} />
          <SignalPreview observations={detail?.recentObservations ?? []} />
        </div>
      </div>
    </GlassPanel>
  );
}

function CartCardMetric({
  label,
  value,
  tone = "stone"
}: {
  label: string;
  value: number;
  tone?: "stone" | "rose" | "amber";
}) {
  return (
    <div className="rounded-2xl bg-white/50 px-2.5 py-2">
      <p className="text-[0.68rem] font-medium text-stone-500">{label}</p>
      <p className={["mt-1 text-base font-semibold sm:text-lg", tone === "rose" ? "text-rose-700" : tone === "amber" ? "text-amber-700" : "text-stone-950"].join(" ")}>
        {value}
      </p>
    </div>
  );
}

function IpadSlotTile({
  ipad,
  selected,
  onSelect
}: {
  ipad: DashboardCartDetail["ipadStatuses"][number];
  selected: boolean;
  onSelect: () => void;
}) {
  const isMissing = ipad.status === "suspected_missing";
  return (
    <button
      type="button"
      onClick={onSelect}
      className={[
        "aspect-square rounded-2xl border text-center transition focus:outline-none focus:ring-2",
        "flex flex-col items-center justify-center gap-1.5 shadow-sm",
        isMissing
          ? "border-rose-300/90 bg-rose-50/90 text-rose-900 focus:ring-rose-400/35"
          : "border-sage-300/90 bg-sage-100/90 text-sage-900 focus:ring-sage-500/35",
        selected
          ? isMissing
            ? "ring-2 ring-rose-500/35 shadow-md shadow-rose-900/10"
            : "ring-2 ring-sage-500/35 shadow-md shadow-sage-900/10"
          : "hover:-translate-y-0.5 hover:shadow-md"
      ].join(" ")}
      title={`${ipad.display_name} ${isMissing ? "疑似缺少" : "疑似在車"}`}
    >
      <span className="font-mono text-sm font-bold sm:text-base">{getIpadSlotLabel(ipad)}</span>
      <span
        className={[
          "h-2 w-2 rounded-full shadow-sm",
          isMissing ? "bg-rose-500 shadow-rose-500/40" : "bg-sage-600 shadow-sage-600/40"
        ].join(" ")}
      />
    </button>
  );
}

function BleObservationList({ observations }: { observations: DashboardCartDetail["recentObservations"] }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-semibold text-stone-500">BLE 訊號流</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-2">
        {observations.length === 0 ? (
          <p className="rounded-2xl border border-white/70 bg-white/35 p-3 text-sm text-stone-500 sm:col-span-2">尚無觀測資料。</p>
        ) : (
          observations.slice(0, 12).map((observation) => (
            <div key={observation.id} className="rounded-2xl border border-white/70 bg-white/45 px-3 py-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-stone-900">{observation.ble_name ?? "未命名 BLE"}</p>
                  <p className="mt-0.5 font-mono text-xs text-stone-500">{observation.ble_address ?? "無位址"}</p>
                </div>
                <StatusBadge tone={observation.match_method === "display_name" ? "online" : "muted"}>
                  {observation.match_method === "display_name" ? "matched" : "未知 BLE"}
                </StatusBadge>
              </div>
              <p className="mt-2 text-xs text-stone-500">
                RSSI {observation.rssi} · {formatDateTime(observation.received_at)}
              </p>
              {observation.matched_ipad ? (
                <p className="mt-1 truncate text-xs text-sage-800">
                  對應 {observation.matched_ipad.display_name} · {observation.matched_ipad.username}
                </p>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ScannerPanel({ scanner }: { scanner: DashboardCartDetail["scanner"] }) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/42 p-4">
      <p className="text-xs font-semibold text-stone-500">掃描器</p>
      {scanner ? (
        <div className="mt-2">
          <p className="font-medium text-stone-900">{scanner.scanner_code}</p>
          <p className="mt-1 text-xs text-stone-500">最後回報 {formatDateTime(scanner.last_seen_at)}</p>
          <p className="mt-1 text-xs text-stone-500">韌體 {scanner.firmware_version ?? "未知"}</p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-stone-500">尚未註冊掃描器。</p>
      )}
    </div>
  );
}

function IpadInspector({ ipad }: { ipad: DashboardCartDetail["ipadStatuses"][number] | null }) {
  if (!ipad) {
    return (
      <div className="rounded-2xl border border-white/70 bg-white/42 p-4 text-sm text-stone-500">
        尚未選取 iPad。
      </div>
    );
  }
  const isMissing = ipad.status === "suspected_missing";
  return (
    <div className="rounded-2xl border border-white/70 bg-white/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-lg font-bold text-stone-950">{getIpadSlotLabel(ipad)}</p>
          <p className="mt-1 truncate font-mono text-sm font-semibold text-stone-900">{ipad.display_name}</p>
        </div>
        <StatusBadge tone={isMissing ? "offline" : "online"}>{isMissing ? "疑似缺少" : "疑似在車"}</StatusBadge>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-stone-600">
        <p>{ipad.username} · {formatRole(ipad.role)}</p>
        <p>最近證據 {formatDateTime(ipad.last_seen_at)}</p>
        <p>RSSI {ipad.rssi ?? "無"} · 信心 {formatConfidence(ipad.confidence)}</p>
        <p>{formatMatchMethod(ipad.match_method)} · {ipad.evidence_ble_name ?? "無匹配證據"}</p>
      </div>
    </div>
  );
}

function SignalPreview({ observations }: { observations: DashboardCartDetail["recentObservations"] }) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/42 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-stone-500">最近 BLE</p>
        <span className="text-xs text-stone-400">{observations.length} 筆</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {observations.slice(0, 10).map((observation) => (
          <span
            key={observation.id}
            className={[
              "rounded-full border px-2.5 py-1 text-xs font-medium",
              observation.matched_ipad ? "border-sage-200 bg-sage-50 text-sage-800" : "border-amber-200 bg-amber-50 text-amber-800"
            ].join(" ")}
          >
            {observation.rssi} RSSI
          </span>
        ))}
        {observations.length === 0 ? <span className="text-sm text-stone-500">尚無訊號</span> : null}
      </div>
    </div>
  );
}

function SegmentButton({
  active,
  onClick,
  children
}: React.PropsWithChildren<{ active: boolean; onClick: () => void }>) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-xl px-3 py-2 text-sm font-semibold transition",
        active ? "bg-white text-stone-950 shadow-sm shadow-stone-900/5" : "text-stone-500 hover:text-stone-900"
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function FilterButton({
  active,
  tone = "stone",
  onClick,
  children
}: React.PropsWithChildren<{ active: boolean; tone?: "stone" | "sage" | "rose"; onClick: () => void }>) {
  const activeClass =
    tone === "sage"
      ? "border-sage-600 bg-sage-700 text-white"
      : tone === "rose"
        ? "border-rose-600 bg-rose-700 text-white"
        : "border-stone-900 bg-stone-950 text-white";

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
        active
          ? activeClass
          : "border-white/70 bg-white/45 text-stone-600 hover:bg-white/75 hover:text-stone-950"
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function MiniStat({
  label,
  value,
  tone = "stone"
}: {
  label: string;
  value: number;
  tone?: "stone" | "sage" | "rose" | "amber" | "mist";
}) {
  return (
    <div className={["rounded-2xl border border-white/70 bg-white/40 px-3 py-2", miniStatToneClass(tone)].join(" ")}>
      <p className="text-xs text-stone-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-stone-950">{value}</p>
    </div>
  );
}

function miniStatToneClass(tone: "stone" | "sage" | "rose" | "amber" | "mist"): string {
  switch (tone) {
    case "sage":
      return "shadow-[inset_0_0_0_1px_rgba(115,138,105,0.16)]";
    case "rose":
      return "shadow-[inset_0_0_0_1px_rgba(190,96,116,0.2)]";
    case "amber":
      return "shadow-[inset_0_0_0_1px_rgba(217,119,6,0.18)]";
    case "mist":
      return "shadow-[inset_0_0_0_1px_rgba(92,124,134,0.16)]";
    default:
      return "";
  }
}

function formatRole(role: string): string {
  if (role === "teacher") return "教師平板";
  if (role === "student") return "學生平板";
  if (role === "special") return "特殊設備";
  return role;
}

function formatConfidence(value: number | null): string {
  if (value === null) return "無";
  return `${Math.round(value * 100)}%`;
}

function formatMatchMethod(value: string | null): string {
  if (value === "display_name") return "名稱匹配";
  if (value === "unknown" || value === null) return "無匹配";
  return value;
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

function BackIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-stone-700"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function statusTone(status: string): "normal" | "warning" | "offline" | "muted" {
  if (status === "normal") return "normal";
  if (status === "warning") return "warning";
  if (status === "offline") return "offline";
  return "muted";
}

function cartStatusBarClass(cart: DashboardSummary["carts"][number]): string {
  if (!cart.scanner_online) return "bg-stone-300";
  if (cart.unexpected_count > 0) return "bg-amber-400";
  if (cart.suspected_missing_count > 0) return "bg-rose-400";
  return "bg-sage-500";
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
