import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { POST } from "../app/admin-login/route";

function loginRequest(secret: string): NextRequest {
  const body = new FormData();
  body.set("admin_secret", secret);

  return new NextRequest("http://localhost/admin-login", {
    method: "POST",
    body
  });
}

describe("admin-login route", () => {
  const originalSecret = process.env.ADMIN_SHARED_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.ADMIN_SHARED_SECRET;
      return;
    }

    process.env.ADMIN_SHARED_SECRET = originalSecret;
  });

  it("sets an httpOnly strict admin cookie when the submitted secret matches", async () => {
    process.env.ADMIN_SHARED_SECRET = "admin-shared-secret";

    const response = await POST(loginRequest("admin-shared-secret"));
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/");
    expect(setCookie).toContain("ipad_inventory_admin=admin-shared-secret");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=strict");
  });

  it("does not set the admin cookie when the submitted secret is wrong", async () => {
    process.env.ADMIN_SHARED_SECRET = "admin-shared-secret";

    const response = await POST(loginRequest("wrong"));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/");
    expect(response.headers.get("set-cookie") ?? "").not.toContain("ipad_inventory_admin");
  });

  it("does not set the admin cookie when the shared secret is not configured", async () => {
    delete process.env.ADMIN_SHARED_SECRET;

    const response = await POST(loginRequest("admin-shared-secret"));

    expect(response.status).toBe(303);
    expect(response.headers.get("set-cookie") ?? "").not.toContain("ipad_inventory_admin");
  });
});
