import React from "react";
import { GlassPanel, PrimaryButton } from "@/components/ui";

export function ImportForm() {
  return (
    <div className="space-y-4">
      <GlassPanel as="div" className="p-5">
        <form>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="grid gap-1 text-sm font-medium text-stone-800">
            CSV 檔案
            <input
              type="file"
              accept=".csv,text/csv"
              className="min-h-10 rounded-xl border border-white/80 bg-white/65 px-3 py-2 text-sm text-stone-800 shadow-inner shadow-stone-950/5 file:mr-3 file:rounded-lg file:border-0 file:bg-mist-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-mist-800 hover:file:bg-mist-200"
            />
          </label>
          <PrimaryButton type="button" variant="secondary" disabled>
            匯入尚未啟用
          </PrimaryButton>
        </div>
        </form>
      </GlassPanel>
      <GlassPanel className="p-5">
        <p className="max-w-3xl text-sm leading-6 text-stone-600">
        瀏覽器端不保存管理密鑰，因此這個 MVP 先提供本機 CSV 選取介面。正式匯入需改由伺服器端 action 或受保護後台呼叫既有管理 API，
        避免把管理憑證放進 client JS。
        </p>
      </GlassPanel>
    </div>
  );
}
