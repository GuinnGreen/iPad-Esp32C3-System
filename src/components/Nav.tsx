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
    <header className="sticky top-0 z-20 border-b border-white/55 bg-white/45 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-normal text-stone-950">
          <span className="h-2.5 w-2.5 rounded-full bg-sage-500 shadow-sm shadow-sage-500/40" />
          <span>iPad 盤點管理</span>
        </Link>
        <nav aria-label="管理頁面" className="flex gap-1 overflow-x-auto">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium text-stone-600 transition hover:bg-white/55 hover:text-stone-950 focus:outline-none focus:ring-2 focus:ring-sage-500/30"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
