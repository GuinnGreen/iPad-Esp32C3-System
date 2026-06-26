import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET as getCartDetail } from "../app/api/admin/cart-detail/route";
import { GET as getDashboardSummary } from "../app/api/admin/dashboard-summary/route";
import { createServiceSupabaseClient } from "../lib/supabase";
import { getDashboardCartDetail, getDashboardSummary as loadDashboardSummary } from "../lib/dashboardData";

vi.mock("../lib/supabase", () => ({
  createServiceSupabaseClient: vi.fn()
}));

vi.mock("../lib/dashboardData", () => ({
  getDashboardSummary: vi.fn(),
  getDashboardCartDetail: vi.fn()
}));

function adminRequest(path: string, secret = "shared-admin-secret"): NextRequest {
  return new NextRequest(
    new Request(`http://localhost${path}`, {
      headers: {
        "x-admin-secret": secret
      }
    })
  );
}

async function responseBody(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("dashboard admin API routes", () => {
  const originalAdminSecret = process.env.ADMIN_SHARED_SECRET;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalAdminSecret === undefined) {
      delete process.env.ADMIN_SHARED_SECRET;
      return;
    }
    process.env.ADMIN_SHARED_SECRET = originalAdminSecret;
  });

  it("protects dashboard summary behind the admin secret", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    const response = await getDashboardSummary(adminRequest("/api/admin/dashboard-summary", "wrong-secret"));

    await expect(responseBody(response)).resolves.toEqual({ error: "Unauthorized admin request" });
    expect(response.status).toBe(401);
    expect(loadDashboardSummary).not.toHaveBeenCalled();
  });

  it("returns dashboard summary data with the service Supabase client", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";
    const supabase = { service: true };
    vi.mocked(createServiceSupabaseClient).mockReturnValue(supabase as never);
    vi.mocked(loadDashboardSummary).mockResolvedValue({
      metrics: {
        cartCount: 17,
        ipadCount: 502,
        scannerOnlineCount: 1,
        scannerOfflineCount: 16,
        suspectedMissingCount: 0,
        lastCalculatedAt: "2026-06-26T05:52:11.731Z"
      },
      carts: []
    });

    const response = await getDashboardSummary(adminRequest("/api/admin/dashboard-summary"));

    await expect(responseBody(response)).resolves.toMatchObject({
      metrics: { cartCount: 17, ipadCount: 502 }
    });
    expect(response.status).toBe(200);
    expect(loadDashboardSummary).toHaveBeenCalledWith(supabase);
  });

  it("requires cart_code for cart detail requests", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";

    const response = await getCartDetail(adminRequest("/api/admin/cart-detail"));

    await expect(responseBody(response)).resolves.toEqual({ error: "cart_code is required" });
    expect(response.status).toBe(400);
    expect(getDashboardCartDetail).not.toHaveBeenCalled();
  });

  it("returns selected cart detail data with recent observations", async () => {
    process.env.ADMIN_SHARED_SECRET = "shared-admin-secret";
    const supabase = { service: true };
    vi.mocked(createServiceSupabaseClient).mockReturnValue(supabase as never);
    vi.mocked(getDashboardCartDetail).mockResolvedValue({
      cart: { id: "cart-1", cart_code: "CART-01", name: "第 1 車" },
      scanner: null,
      expectedIpads: [],
      recentObservations: [],
      ipadStatuses: []
    });

    const response = await getCartDetail(adminRequest("/api/admin/cart-detail?cart_code=CART-01"));

    await expect(responseBody(response)).resolves.toMatchObject({
      cart: { cart_code: "CART-01" },
      recentObservations: [],
      ipadStatuses: []
    });
    expect(response.status).toBe(200);
    expect(getDashboardCartDetail).toHaveBeenCalledWith(supabase, "CART-01");
  });
});
