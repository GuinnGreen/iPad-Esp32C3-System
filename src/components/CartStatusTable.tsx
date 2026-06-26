import React from "react";
import type { AdminCart } from "@/lib/adminData";

type CartStatusTableProps = {
  carts: AdminCart[];
};

export function CartStatusTable({ carts }: CartStatusTableProps) {
  if (carts.length === 0) {
    return <p className="border border-zinc-200 bg-white px-4 py-6 text-sm text-zinc-600">目前沒有充電車資料。</p>;
  }

  return (
    <div className="overflow-x-auto border border-zinc-200 bg-white">
      <table className="min-w-[760px] w-full border-collapse text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-normal text-zinc-600">
          <tr>
            <th className="px-3 py-2">車號</th>
            <th className="px-3 py-2">名稱</th>
            <th className="px-3 py-2 text-right">iPad 數</th>
            <th className="px-3 py-2">掃描器</th>
            <th className="px-3 py-2">最後回報</th>
            <th className="px-3 py-2">狀態</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {carts.map((cart) => (
            <tr key={cart.id} className="align-top hover:bg-zinc-50">
              <td className="whitespace-nowrap px-3 py-2 font-mono text-sm text-zinc-950">{cart.cart_code}</td>
              <td className="px-3 py-2 font-medium text-zinc-950">{cart.name}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right text-zinc-800">{cart.ipad_count} 台</td>
              <td className="px-3 py-2 text-zinc-700">
                {cart.scanner ? (
                  <span>
                    <span className="font-medium text-zinc-900">{cart.scanner.scanner_code}</span>
                    <span className="text-zinc-500"> / {cart.scanner.name}</span>
                  </span>
                ) : (
                  <span className="text-zinc-500">未註冊</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-zinc-700">{formatDateTime(cart.scanner?.last_seen_at)}</td>
              <td className="whitespace-nowrap px-3 py-2">
                <span className={getScannerStatusClass(cart.scanner?.is_active ?? false)}>
                  {cart.scanner ? (cart.scanner.is_active ? "啟用" : "停用") : "未設定"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

function getScannerStatusClass(isActive: boolean): string {
  return [
    "inline-flex rounded px-2 py-1 text-xs font-semibold",
    isActive ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"
  ].join(" ");
}
