import React from "react";
import { DataTableShell, GlassPanel, StatusBadge } from "@/components/ui";
import type { AdminAnomaly } from "@/lib/adminData";

type AnomalyTableProps = {
  anomalies: AdminAnomaly[];
};

export function AnomalyTable({ anomalies }: AnomalyTableProps) {
  if (anomalies.length === 0) {
    return (
      <GlassPanel className="p-5 text-sm text-stone-600">
        <p>目前沒有異常快照。</p>
      </GlassPanel>
    );
  }

  return (
    <DataTableShell>
      <table className="admin-table min-w-[980px]">
        <thead>
          <tr>
            <th>時間</th>
            <th>充電車</th>
            <th>狀態</th>
            <th className="text-right">應到</th>
            <th className="text-right">疑似缺少</th>
            <th className="text-right">非預期</th>
            <th>摘要</th>
          </tr>
        </thead>
        <tbody>
          {anomalies.map((anomaly) => (
            <tr key={anomaly.id} className="align-top hover:bg-white/50">
              <td className="whitespace-nowrap text-stone-700">{formatDateTime(anomaly.calculated_at)}</td>
              <td className="font-medium text-stone-950">
                {anomaly.cart ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="rounded-lg bg-mist-100 px-2 py-1 font-mono text-xs font-semibold text-mist-800">
                      {anomaly.cart.cart_code}
                    </span>
                    <span>{anomaly.cart.name}</span>
                  </span>
                ) : (
                  "未知充電車"
                )}
              </td>
              <td className="whitespace-nowrap">
                <StatusBadge tone={getStatusTone(anomaly.status)}>{formatStatus(anomaly.status)}</StatusBadge>
              </td>
              <td className="text-right text-stone-700">{anomaly.expected_count}</td>
              <td className="text-right font-semibold text-rose-700">{anomaly.suspected_missing_count}</td>
              <td className="text-right font-semibold text-amber-700">{anomaly.unexpected_count}</td>
              <td className="max-w-xl text-stone-700">{summarizeDetails(anomaly.details)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTableShell>
  );
}

function summarizeDetails(details: unknown): string {
  if (!isRecord(details)) {
    return "無明細";
  }

  const parts = [
    summarizeList("缺少", details.suspectedMissing),
    summarizeList("在場", details.likelyPresent),
    summarizeList("陌生 BLE", details.unexpectedBleNames),
    summarizeList("錯車", details.misplacedIpads)
  ].filter((part) => part.length > 0);

  return parts.length > 0 ? parts.join("；") : "無明細";
}

function summarizeList(label: string, value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) {
    return "";
  }

  const items = value.filter((item): item is string => typeof item === "string");
  if (items.length === 0) {
    return "";
  }

  const visibleItems = items.slice(0, 3).join("、");
  const suffix = items.length > 3 ? ` 等 ${items.length} 筆` : "";
  return `${label}: ${visibleItems}${suffix}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && Array.isArray(value) === false;
}

function formatStatus(status: string): string {
  if (status === "warning") {
    return "警示";
  }
  if (status === "offline") {
    return "離線";
  }
  if (status === "unknown") {
    return "未知";
  }
  return status;
}

function getStatusTone(status: string): "warning" | "offline" | "muted" {
  if (status === "warning") return "warning";
  if (status === "offline") return "offline";
  return "muted";
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "short",
    timeStyle: "short",
    hour12: false
  }).format(new Date(value));
}
