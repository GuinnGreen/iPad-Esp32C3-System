import React from "react";
import Link from "next/link";

const links = [
  { href: "/", label: "充電車總覽" },
  { href: "/ipads", label: "搜尋 iPad" },
  { href: "/anomalies", label: "異常清單" },
  { href: "/import", label: "匯入清單" }
] as const;

export function Nav() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="text-sm font-semibold tracking-normal text-zinc-950">
          iPad 盤點管理
        </Link>
        <nav aria-label="管理頁面" className="flex gap-1 overflow-x-auto">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
