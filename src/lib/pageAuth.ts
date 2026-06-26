import { timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";

export const adminPageCookieName = "ipad_inventory_admin";

type CookieReader = {
  get: (name: string) => { value: string } | undefined;
};

export async function isPageAdminAuthorized(): Promise<boolean> {
  return isPageAdminAuthorizedFromCookies(await cookies());
}

export function isPageAdminAuthorizedFromCookies(cookieStore: CookieReader): boolean {
  const expectedSecret = getConfiguredAdminSecret();
  if (!expectedSecret) {
    return false;
  }

  const providedSecret = cookieStore.get(adminPageCookieName)?.value ?? "";
  return adminSecretsMatch(providedSecret, expectedSecret);
}

export function isAdminSecretConfigured(): boolean {
  return getConfiguredAdminSecret() !== null;
}

export function adminSecretsMatch(providedSecret: string, expectedSecret: string): boolean {
  const expectedBuffer = Buffer.from(expectedSecret, "utf8");
  const providedBuffer = Buffer.from(providedSecret, "utf8");

  if (providedBuffer.length !== expectedBuffer.length) {
    const paddedBuffer = Buffer.alloc(expectedBuffer.length);
    providedBuffer.copy(paddedBuffer, 0, 0, Math.min(providedBuffer.length, expectedBuffer.length));
    timingSafeEqual(paddedBuffer, expectedBuffer);
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

function getConfiguredAdminSecret(): string | null {
  const expectedSecret = process.env.ADMIN_SHARED_SECRET?.trim();
  return expectedSecret ? expectedSecret : null;
}
