import React from "react";

export function ImportForm() {
  return (
    <div className="space-y-4">
      <form className="border border-zinc-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="grid gap-1 text-sm font-medium text-zinc-800">
            CSV 檔案
            <input
              type="file"
              accept=".csv,text/csv"
              className="min-h-10 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 file:mr-3 file:rounded file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-zinc-800 hover:file:bg-zinc-200"
            />
          </label>
          <button
            type="button"
            disabled
            className="min-h-10 rounded-md bg-zinc-200 px-4 text-sm font-semibold text-zinc-500 disabled:cursor-not-allowed"
          >
            匯入尚未啟用
          </button>
        </div>
      </form>
      <p className="max-w-3xl text-sm leading-6 text-zinc-600">
        瀏覽器端不保存管理密鑰，因此這個 MVP 先提供本機 CSV 選取介面。正式匯入需改由伺服器端 action 或受保護後台呼叫既有管理 API，避免把
        ADMIN_SHARED_SECRET 放進 client JS。
      </p>
    </div>
  );
}
