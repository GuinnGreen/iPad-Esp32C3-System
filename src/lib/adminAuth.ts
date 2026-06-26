import { timingSafeEqual } from "node:crypto";

import type { NextRequest } from "next/server";

import { adminPageCookieName } from "./pageAuth";

const adminSecretHeader = "x-admin-secret";

export function assertAdminRequest(request: NextRequest): void {
  const expectedSecret = process.env.ADMIN_SHARED_SECRET?.trim();
  if (!expectedSecret) {
    throw new Error("ADMIN_SHARED_SECRET is required");
  }

  const providedSecret = request.headers.get(adminSecretHeader) ?? request.cookies.get(adminPageCookieName)?.value ?? "";
  if (!secretsMatch(providedSecret, expectedSecret)) {
    throw new Error("Unauthorized admin request");
  }
}

function secretsMatch(providedSecret: string, expectedSecret: string): boolean {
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
