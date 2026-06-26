import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "../app/api/admin/import-assets/route";

const validCsv = `Display Name,Username,Wi-Fi MAC Address,Serial Number,OS Version,Bluetooth Low Energy Capability,Last Inventory Update,UDID,Bluetooth MAC Address
YZES_IPAD9_001,01_學生01,60:95:BD:AA:AA:01,STUDENT01,26.5,Capable,2026-06-24 01:06:44,student-udid-01,60:95:BD:BB:BB:01`;

function importRequest(csvText: string, mode = "apply", secret = "shared-admin-secret"): NextRequest {
  const formData = new FormData();
  formData.set("mode", mode);
  formData.set("file", new File([csvText], "assets.csv", { type: "text/csv" }));

  return new NextRequest(
    new Request("http://localhost/api/admin/import-assets", {
      method: "POST",
      headers: {
        "x-admin-secret": secret
      },
      body: formData
    })
  );
}

async function responseBody(response: Response): Promise<{ error?: string; errors?: string[] }> {
  return (await response.json()) as { error?: string; errors?: string[] };
}

describe("POST /api/admin/import-assets", () => {
  const originalAdminSecret = process.env.ADMIN_SHARED_SECRET;
  const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalSupabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    restoreEnv("ADMIN_SHARED_SECRET", originalAdminSecret);
    restoreEnv("NEXT_PUBLIC_SUPABASE_URL", originalSupabaseUrl);
    restoreEnv("SUPABASE_SERVICE_ROLE_KEY", originalSupabaseServiceRoleKey);
  });

  it("masks Supabase/env import failures with a generic 500 body and logs the internal error", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await POST(importRequest(validCsv));
    const body = await responseBody(response);

    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "Import failed" });
    expect(body.error).not.toContain("SUPABASE");
    expect(body.error).not.toContain("Supabase");
    expect(body.error).not.toContain("env");
    expect(consoleError).toHaveBeenCalledWith("Admin route error", expect.any(Error));
  });

  it("keeps unauthorized admin requests as the expected 401 response", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    const response = await POST(importRequest(validCsv, "apply", "wrong-secret"));
    const body = await responseBody(response);

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Unauthorized admin request" });
  });

  it("keeps invalid import modes as useful 400 responses", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    const response = await POST(importRequest(validCsv, "delete"));
    const body = await responseBody(response);

    expect(response.status).toBe(400);
    expect(body).toEqual({ error: "Invalid import mode" });
  });

  it("keeps CSV validation failures as useful 400 responses", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    const response = await POST(importRequest("Display Name,Username\nYZES_IPAD9_001,01_學生01"));
    const body = await responseBody(response);

    expect(response.status).toBe(400);
    expect(body).toMatchObject({
      applied: false,
      errors: expect.arrayContaining(["Missing required column: Wi-Fi MAC Address"])
    });
  });
});

function restoreEnv(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }

  process.env[key] = value;
}
