import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { assertAdminRequest } from "../lib/adminAuth";

function adminRequest(secret?: string): NextRequest {
  const headers = new Headers();
  if (secret !== undefined) {
    headers.set("x-admin-secret", secret);
  }

  return new NextRequest(new Request("http://localhost/api/admin/import-assets", { headers }));
}

function cookieAdminRequest(secret: string): NextRequest {
  return new NextRequest(
    new Request("http://localhost/api/admin/dashboard-summary", {
      headers: {
        cookie: `ipad_inventory_admin=${encodeURIComponent(secret)}`
      }
    })
  );
}

describe("assertAdminRequest", () => {
  const originalSecret = process.env.ADMIN_SHARED_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.ADMIN_SHARED_SECRET;
      return;
    }

    process.env.ADMIN_SHARED_SECRET = originalSecret;
  });

  it("accepts a matching admin secret", () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    expect(() => assertAdminRequest(adminRequest("shared-admin-secret"))).not.toThrow();
  });

  it("accepts the page login cookie for browser-driven admin API calls", () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    expect(() => assertAdminRequest(cookieAdminRequest("shared-admin-secret"))).not.toThrow();
  });

  it("rejects a wrong admin secret without leaking timingSafeEqual length errors", () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    expect(() => assertAdminRequest(adminRequest("short"))).toThrow("Unauthorized admin request");
  });

  it("rejects a missing admin secret header", () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    expect(() => assertAdminRequest(adminRequest())).toThrow("Unauthorized admin request");
  });

  it("treats blank configured admin secrets as missing configuration", () => {
    process.env.ADMIN_SHARED_SECRET = "   ";

    expect(() => assertAdminRequest(adminRequest("anything"))).toThrow(
      "ADMIN_SHARED_SECRET is required"
    );
  });
});
