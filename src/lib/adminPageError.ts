export const adminPageDataErrorMessage = "資料庫連線尚未設定或暫時無法使用。";

export function logAdminPageError(error: unknown): void {
  console.error("Admin page data load error", error);
}
