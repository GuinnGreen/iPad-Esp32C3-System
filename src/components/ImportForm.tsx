"use client";

import React, { useState } from "react";
import { GlassPanel, PrimaryButton } from "@/components/ui";

type ImportResponse = {
  applied?: boolean;
  cartCount?: number;
  ipadCount?: number;
  errors?: string[];
  warnings?: string[];
};

export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ImportResponse | null>(null);

  async function submitImport(mode: "preview" | "apply") {
    if (!file) {
      setResult({ errors: ["請先選擇 Jamf Pro 匯出的 CSV 檔案。"] });
      return;
    }

    setIsSubmitting(true);
    setResult(null);

    const formData = new FormData();
    formData.set("file", file);
    formData.set("mode", mode);

    try {
      const response = await fetch("/api/admin/import-assets", {
        method: "POST",
        body: formData
      });
      const body = (await response.json()) as ImportResponse & { error?: string };

      if (!response.ok) {
        setResult({
          errors: body.errors ?? [body.error ?? "匯入失敗，請把錯誤訊息交給 AI 協助檢查。"],
          warnings: body.warnings
        });
        return;
      }

      setResult(body);
    } catch (error) {
      setResult({
        errors: [error instanceof Error ? error.message : "匯入失敗，請稍後再試。"]
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <GlassPanel as="div" className="p-5">
        <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <label className="grid gap-1 text-sm font-medium text-stone-800">
              Jamf Pro 裝置清單 CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setFile(event.currentTarget.files?.[0] ?? null)}
                className="min-h-10 rounded-xl border border-white/80 bg-white/65 px-3 py-2 text-sm text-stone-800 shadow-inner shadow-stone-950/5 file:mr-3 file:rounded-lg file:border-0 file:bg-mist-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-mist-800 hover:file:bg-mist-200"
              />
            </label>
            <PrimaryButton
              type="button"
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => void submitImport("preview")}
            >
              預覽匯入
            </PrimaryButton>
            <PrimaryButton
              type="button"
              disabled={isSubmitting}
              onClick={() => void submitImport("apply")}
            >
              套用匯入
            </PrimaryButton>
          </div>
        </form>
      </GlassPanel>

      <GlassPanel className="p-5">
        <div className="max-w-3xl space-y-3 text-sm leading-6 text-stone-600">
          <p>
            請上傳 Jamf Pro 匯出的 inventory CSV。系統會依照 Username 判斷車號：
            例如 01_學生01 會歸到 CART-01，教師_01 會歸到 CART-01 的教師機。
          </p>
          <p>
            預覽匯入只檢查欄位與資料；套用匯入才會寫入 Supabase。管理密鑰不會放進瀏覽器程式碼。
          </p>
        </div>
      </GlassPanel>

      {result ? (
        <GlassPanel className="p-5">
          <div className="space-y-3 text-sm text-stone-700">
            {typeof result.cartCount === "number" && typeof result.ipadCount === "number" ? (
              <p className="font-medium text-stone-950">
                {result.applied ? "已套用匯入" : "預覽完成"}：{result.cartCount} 台車、
                {result.ipadCount} 台 iPad。
              </p>
            ) : null}
            {result.errors && result.errors.length > 0 ? (
              <div>
                <p className="font-medium text-red-700">需要修正</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-red-700">
                  {result.errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {result.warnings && result.warnings.length > 0 ? (
              <div>
                <p className="font-medium text-amber-700">提醒</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-amber-700">
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </GlassPanel>
      ) : null}
    </div>
  );
}
