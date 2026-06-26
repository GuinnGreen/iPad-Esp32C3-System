import { afterEach, describe, expect, it } from "vitest";

import { isPageAdminAuthorizedFromCookies } from "../lib/pageAuth";

type CookieMap = Record<string, string>;

function cookieStore(cookies: CookieMap) {
  return {
    get(name: string) {
      const value = cookies[name];
      return value === undefined ? undefined : { value };
    }
  };
}

describe("isPageAdminAuthorizedFromCookies", () => {
  const originalSecret = process.env.ADMIN_SHARED_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.ADMIN_SHARED_SECRET;
      return;
    }

    process.env.ADMIN_SHARED_SECRET = originalSecret;
  });

  it("accepts the admin cookie when it exactly matches the shared secret", () => {
    process.env.ADMIN_SHARED_SECRET = "admin-shared-secret";

    expect(
      isPageAdminAuthorizedFromCookies(cookieStore({ ipad_inventory_admin: "admin-shared-secret" }))
    ).toBe(true);
  });

  it("rejects the admin cookie when it does not match the shared secret", () => {
    process.env.ADMIN_SHARED_SECRET = "admin-shared-secret";

    expect(isPageAdminAuthorizedFromCookies(cookieStore({ ipad_inventory_admin: "wrong" }))).toBe(
      false
    );
  });

  it("rejects missing admin cookies", () => {
    process.env.ADMIN_SHARED_SECRET = "admin-shared-secret";

    expect(isPageAdminAuthorizedFromCookies(cookieStore({}))).toBe(false);
  });

  it("rejects access when the shared secret is not configured", () => {
    delete process.env.ADMIN_SHARED_SECRET;

    expect(
      isPageAdminAuthorizedFromCookies(cookieStore({ ipad_inventory_admin: "admin-shared-secret" }))
    ).toBe(false);
  });

  it("rejects blank configured secrets without throwing", () => {
    process.env.ADMIN_SHARED_SECRET = "   ";

    expect(isPageAdminAuthorizedFromCookies(cookieStore({ ipad_inventory_admin: "anything" }))).toBe(
      false
    );
  });
});
