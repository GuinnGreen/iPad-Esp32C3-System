import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "../app/api/admin/recalculate-cart-status/route";
import { createServiceSupabaseClient } from "../lib/supabase";
import { recalculateCartStatuses } from "../lib/statusRecalculation";

vi.mock("../lib/supabase", () => ({
  createServiceSupabaseClient: vi.fn()
}));

vi.mock("../lib/statusRecalculation", () => ({
  recalculateCartStatuses: vi.fn()
}));

function recalculateRequest(secret = "shared-admin-secret"): NextRequest {
  return new NextRequest(
    new Request("http://localhost/api/admin/recalculate-cart-status", {
      method: "POST",
      headers: {
        "x-admin-secret": secret
      }
    })
  );
}

async function responseBody(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("POST /api/admin/recalculate-cart-status", () => {
  const originalAdminSecret = process.env.ADMIN_SHARED_SECRET;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalAdminSecret === undefined) {
      delete process.env.ADMIN_SHARED_SECRET;
      return;
    }

    process.env.ADMIN_SHARED_SECRET = originalAdminSecret;
  });

  it("requires the admin shared secret", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    const response = await POST(recalculateRequest("wrong-secret"));

    await expect(responseBody(response)).resolves.toEqual({ error: "Unauthorized admin request" });
    expect(response.status).toBe(401);
    expect(recalculateCartStatuses).not.toHaveBeenCalled();
  });

  it("recalculates cart status snapshots with the service Supabase client", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";
    const supabase = { service: true };
    vi.mocked(createServiceSupabaseClient).mockReturnValue(supabase as never);
    vi.mocked(recalculateCartStatuses).mockResolvedValue({
      calculatedAt: "2026-06-26T04:01:00.000Z",
      cartCount: 17,
      snapshotCount: 17
    });

    const response = await POST(recalculateRequest());

    await expect(responseBody(response)).resolves.toEqual({
      calculatedAt: "2026-06-26T04:01:00.000Z",
      cartCount: 17,
      snapshotCount: 17
    });
    expect(response.status).toBe(200);
    expect(recalculateCartStatuses).toHaveBeenCalledWith(supabase);
  });
});
