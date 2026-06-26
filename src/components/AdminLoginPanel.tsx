import React from "react";
import { GlassPanel, PrimaryButton } from "@/components/ui";

export function AdminLoginPanel({ isConfigured }: { isConfigured: boolean }) {
  return (
    <GlassPanel className="p-5 text-sm text-stone-800">
      <div className="max-w-xl space-y-3">
        <div>
          <h2 className="text-base font-semibold tracking-normal text-stone-950">管理登入</h2>
          <p className="mt-1 leading-6 text-stone-600">
            {isConfigured
              ? "請輸入管理密鑰後再檢視盤點資料。"
              : "管理登入尚未設定，請先在伺服器設定管理密鑰。"}
          </p>
        </div>
        {isConfigured ? (
          <form action="/admin-login" method="post" className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="grid gap-1 font-medium text-stone-800">
              管理密鑰
              <input
                type="password"
                name="admin_secret"
                required
                autoComplete="current-password"
                className="min-h-10 rounded-xl border border-white/80 bg-white/65 px-3 py-2 text-sm text-stone-900 outline-none shadow-inner shadow-stone-950/5 focus:border-sage-300 focus:ring-2 focus:ring-sage-500/20"
              />
            </label>
            <PrimaryButton type="submit">登入</PrimaryButton>
          </form>
        ) : null}
      </div>
    </GlassPanel>
  );
}
