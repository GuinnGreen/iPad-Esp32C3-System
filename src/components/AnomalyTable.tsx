import React from "react";
import type { AdminAnomaly } from "@/lib/adminData";

type AnomalyTableProps = {
  anomalies: AdminAnomaly[];
};

export function AnomalyTable({ anomalies }: AnomalyTableProps) {
  if (anomalies.length === 0) {
    return <p className="border border-zinc-200 bg-white px-4 py-6 text-sm text-zinc-600">目前沒有異常快照。</p>;
  }

  return (
    <div className="overflow-x-auto border border-zinc-200 bg-white">
      <table className="min-w-[980px] w-full border-collapse text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-normal text-zinc-600">
          <tr>
            <th className="px-3 py-2">時間</th>
            <th className="px-3 py-2">充電車</th>
            <th className="px-3 py-2">狀態</th>
            <th className="px-3 py-2 text-right">應到</th>
            <th className="px-3 py-2 text-right">疑似缺少</th>
            <th className="px-3 py-2 text-right">非預期</th>
            <th className="px-3 py-2">摘要</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {anomalies.map((anomaly) => (
            <tr key={anomaly.id} className="align-top hover:bg-zinc-50">
              <td className="whitespace-nowrap px-3 py-2 text-zinc-700">{formatDateTime(anomaly.calculated_at)}</td>
              <td className="px-3 py-2 font-medium text-zinc-950">
                {anomaly.cart ? `${anomaly.cart.cart_code} / ${anomaly.cart.name}` : "未知充電車"}
              </td>
              <td className="whitespace-nowrap px-3 py-2">
                <span className={getStatusClass(anomaly.status)}>{formatStatus(anomaly.status)}</span>
              </td>
              <td className="px-3 py-2 text-right text-zinc-700">{anomaly.expected_count}</td>
              <td className="px-3 py-2 text-right text-zinc-700">{anomaly.suspected_missing_count}</td>
              <td className="px-3 py-2 text-right text-zinc-700">{anomaly.unexpected_count}</td>
              <td className="max-w-xl px-3 py-2 text-zinc-700">{summarizeDetails(anomaly.details)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

function getStatusClass(status: string): string {
  const color = status === "offline" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800";
  return `inline-flex rounded px-2 py-1 text-xs font-semibold ${color}`;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "short",
    timeStyle: "short",
    hour12: false
  }).format(new Date(value));
}
