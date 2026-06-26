import React from "react";

export function AdminLoginPanel({ isConfigured }: { isConfigured: boolean }) {
  return (
    <section className="border border-zinc-200 bg-white p-4 text-sm text-zinc-800">
      <div className="max-w-xl space-y-3">
        <div>
          <h2 className="text-base font-semibold tracking-normal text-zinc-950">管理登入</h2>
          <p className="mt-1 leading-6 text-zinc-600">
            {isConfigured
              ? "請輸入管理密鑰後再檢視盤點資料。"
              : "管理登入尚未設定，請先在伺服器設定管理密鑰。"}
          </p>
        </div>
        {isConfigured ? (
          <form action="/admin-login" method="post" className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="grid gap-1 font-medium text-zinc-800">
              管理密鑰
              <input
                type="password"
                name="admin_secret"
                required
                autoComplete="current-password"
                className="min-h-10 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              />
            </label>
            <button
              type="submit"
              className="min-h-10 rounded-md bg-zinc-950 px-4 text-sm font-semibold text-white hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              登入
            </button>
          </form>
        ) : null}
      </div>
    </section>
  );
}
