import React from "react";
import { DataTableShell, GlassPanel, StatusBadge } from "@/components/ui";
import type { AdminCart } from "@/lib/adminData";

type CartStatusTableProps = {
  carts: AdminCart[];
};

export function CartStatusTable({ carts }: CartStatusTableProps) {
  if (carts.length === 0) {
    return (
      <GlassPanel className="p-5 text-sm text-stone-600">
        <p>目前沒有充電車資料。</p>
      </GlassPanel>
    );
  }

  return (
    <DataTableShell>
      <table className="admin-table min-w-[760px]">
        <thead>
          <tr>
            <th>車號</th>
            <th>名稱</th>
            <th className="text-right">iPad 數</th>
            <th>掃描器</th>
            <th>最後回報</th>
            <th>狀態</th>
          </tr>
        </thead>
        <tbody>
          {carts.map((cart) => (
            <tr key={cart.id} className="align-top hover:bg-white/50">
              <td className="whitespace-nowrap font-mono text-sm font-semibold text-stone-950">{cart.cart_code}</td>
              <td className="font-medium text-stone-950">{cart.name}</td>
              <td className="whitespace-nowrap text-right text-stone-800">{cart.ipad_count} 台</td>
              <td className="text-stone-700">
                {cart.scanner ? (
                  <span>
                    <span className="font-medium text-stone-900">{cart.scanner.scanner_code}</span>
                    <span className="text-stone-500"> / {cart.scanner.name}</span>
                  </span>
                ) : (
                  <span className="text-stone-500">未註冊</span>
                )}
              </td>
              <td className="whitespace-nowrap text-stone-700">{formatDateTime(cart.scanner?.last_seen_at)}</td>
              <td className="whitespace-nowrap">
                <StatusBadge tone={cart.scanner?.is_active ? "normal" : "muted"}>
                  {cart.scanner ? (cart.scanner.is_active ? "啟用" : "停用") : "未設定"}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTableShell>
  );
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "尚無資料";
  }

  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "short",
    timeStyle: "short",
    hour12: false
  }).format(new Date(value));
}
