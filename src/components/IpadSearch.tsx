import React from "react";
import type { AdminIpad } from "@/lib/adminData";

type IpadSearchProps = {
  query: string;
  ipads: AdminIpad[];
};

export function IpadSearch({ query, ipads }: IpadSearchProps) {
  return (
    <div className="space-y-4">
      <form action="/ipads" className="flex flex-col gap-2 border border-zinc-200 bg-white p-3 sm:flex-row">
        <label className="sr-only" htmlFor="q">
          搜尋 iPad
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="輸入名稱、Username、序號或 UDID"
          className="min-h-10 flex-1 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
        />
        <button
          type="submit"
          className="min-h-10 rounded-md bg-zinc-950 px-4 text-sm font-semibold text-white hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        >
          搜尋
        </button>
      </form>

      {ipads.length === 0 ? (
        <p className="border border-zinc-200 bg-white px-4 py-6 text-sm text-zinc-600">沒有找到符合條件的 iPad。</p>
      ) : (
        <div className="overflow-x-auto border border-zinc-200 bg-white">
          <table className="min-w-[900px] w-full border-collapse text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-normal text-zinc-600">
              <tr>
                <th className="px-3 py-2">名稱</th>
                <th className="px-3 py-2">Username</th>
                <th className="px-3 py-2">角色</th>
                <th className="px-3 py-2">序號</th>
                <th className="px-3 py-2">充電車</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {ipads.map((ipad) => (
                <tr key={ipad.id} className="hover:bg-zinc-50">
                  <td className="px-3 py-2 font-medium text-zinc-950">{ipad.display_name}</td>
                  <td className="px-3 py-2 font-mono text-sm text-zinc-800">{ipad.username}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-zinc-700">{formatRole(ipad.role)}</td>
                  <td className="px-3 py-2 font-mono text-sm text-zinc-700">{ipad.serial_number}</td>
                  <td className="px-3 py-2 text-zinc-700">
                    {ipad.cart ? `${ipad.cart.cart_code} / ${ipad.cart.name}` : "未分配"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
