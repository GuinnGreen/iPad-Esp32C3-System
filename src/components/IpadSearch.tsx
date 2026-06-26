import React from "react";
import { DataTableShell, GlassPanel, PrimaryButton, StatusBadge } from "@/components/ui";
import type { AdminIpad } from "@/lib/adminData";

type IpadSearchProps = {
  query: string;
  ipads: AdminIpad[];
};

export function IpadSearch({ query, ipads }: IpadSearchProps) {
  return (
    <div className="space-y-4">
      <GlassPanel as="div" className="p-3">
        <form action="/ipads" className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="q">
          搜尋 iPad
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="輸入名稱、Username、序號或 UDID"
          className="min-h-10 flex-1 rounded-xl border border-white/80 bg-white/65 px-3 text-sm text-stone-950 outline-none shadow-inner shadow-stone-950/5 placeholder:text-stone-400 focus:border-sage-300 focus:ring-2 focus:ring-sage-500/20"
        />
        <PrimaryButton type="submit">搜尋</PrimaryButton>
        </form>
      </GlassPanel>

      {ipads.length === 0 ? (
        <GlassPanel className="p-5 text-sm text-stone-600">
          <p>沒有找到符合條件的 iPad。</p>
        </GlassPanel>
      ) : (
        <DataTableShell>
          <table className="admin-table min-w-[900px]">
            <thead>
              <tr>
                <th>名稱</th>
                <th>Username</th>
                <th>角色</th>
                <th>序號</th>
                <th>充電車</th>
              </tr>
            </thead>
            <tbody>
              {ipads.map((ipad) => (
                <tr key={ipad.id} className="hover:bg-white/50">
                  <td className="font-medium text-stone-950">{ipad.display_name}</td>
                  <td className="font-mono text-sm text-stone-800">{ipad.username}</td>
                  <td className="whitespace-nowrap">
                    <StatusBadge tone={roleTone(ipad.role)}>{formatRole(ipad.role)}</StatusBadge>
                  </td>
                  <td className="font-mono text-sm text-stone-700">{ipad.serial_number}</td>
                  <td className="text-stone-700">
                    {ipad.cart ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="rounded-lg bg-mist-100 px-2 py-1 font-mono text-xs font-semibold text-mist-800">
                          {ipad.cart.cart_code}
                        </span>
                        <span>{ipad.cart.name}</span>
                      </span>
                    ) : (
                      <StatusBadge tone="muted">未分配</StatusBadge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}
    </div>
  );
}

function formatRole(role: string): string {
  if (role === "student") {
    return "學生";
  }
  if (role === "teacher") {
    return "教師";
  }
  if (role === "special") {
    return "特殊";
  }
  return role;
}

function roleTone(role: string): "normal" | "info" | "warning" | "muted" {
  if (role === "student") return "normal";
  if (role === "teacher") return "info";
  if (role === "special") return "warning";
  return "muted";
}
