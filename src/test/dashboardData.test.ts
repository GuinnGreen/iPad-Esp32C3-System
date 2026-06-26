import { describe, expect, it } from "vitest";

import {
  getDashboardSummary,
  getDashboardCartDetail,
  type DashboardDataSupabase
} from "../lib/dashboardData";

type SupabaseError = { message: string; details?: string; hint?: string; code?: string };

class FakeSupabase {
  readonly calls: Array<{ table: string; action: string; column?: string; payload?: unknown }> = [];
  carts = [
    {
      id: "cart-1",
      cart_code: "CART-01",
      name: "第 1 車",
      sort_order: 1,
      is_required_inventory: true,
      ipads: [
        { id: "ipad-1", display_name: "YZES_IPAD9_001", username: "01_學生01", role: "student" },
        { id: "ipad-2", display_name: "YZES_IPAD9_002", username: "01_學生02", role: "student" }
      ],
      scanners: [
        {
          id: "scanner-1",
          scanner_code: "scanner-cart-01",
          name: "CART-01 ESP32-C3",
          last_seen_at: "2026-06-26T04:01:00.000Z",
          firmware_version: "0.1.0",
          is_active: true
        }
      ]
    },
    {
      id: "cart-2",
      cart_code: "CART-02",
      name: "第 2 車",
      sort_order: 2,
      is_required_inventory: true,
      ipads: [{ id: "ipad-3", display_name: "YZES_IPAD9_003", username: "02_學生01", role: "student" }],
      scanners: []
    }
  ];
  ipads = [{ id: "ipad-1" }, { id: "ipad-2" }, { id: "ipad-3" }, { id: "ipad-special" }];
  snapshots = [
    {
      id: "snapshot-new",
      cart_id: "cart-1",
      calculated_at: "2026-06-26T04:01:30.000Z",
      expected_count: 2,
      likely_present_count: 1,
      suspected_missing_count: 1,
      unexpected_count: 1,
      scanner_online: true,
      status: "warning",
      details: { suspectedMissing: ["YZES_IPAD9_002"], unexpectedBleNames: ["UNKNOWN"] }
    },
    {
      id: "snapshot-old",
      cart_id: "cart-1",
      calculated_at: "2026-06-26T03:59:00.000Z",
      expected_count: 2,
      likely_present_count: 0,
      suspected_missing_count: 2,
      unexpected_count: 0,
      scanner_online: false,
      status: "offline",
      details: {}
    },
    {
      id: "snapshot-cart-2",
      cart_id: "cart-2",
      calculated_at: "2026-06-26T04:01:15.000Z",
      expected_count: 1,
      likely_present_count: 0,
      suspected_missing_count: 1,
      unexpected_count: 0,
      scanner_online: false,
      status: "offline",
      details: { suspectedMissing: ["YZES_IPAD9_003"] }
    }
  ];
  observations = [
    {
      id: "observation-1",
      received_at: "2026-06-26T04:01:40.000Z",
      observed_at: "2026-06-26T04:01:00.000Z",
      ble_name: "YZES_IPAD9_001",
      ble_address: "AA:BB:CC:DD:EE:01",
      rssi: -61,
      match_method: "display_name",
      confidence: 0.9,
      matched_ipad_id: "ipad-1",
      ipads: { display_name: "YZES_IPAD9_001", username: "01_學生01" }
    },
    {
      id: "observation-unknown",
      received_at: "2026-06-26T04:01:42.000Z",
      observed_at: "2026-06-26T04:01:02.000Z",
      ble_name: null,
      ble_address: "AA:BB:CC:DD:EE:99",
      rssi: -82,
      match_method: "unknown",
      confidence: 0,
      matched_ipad_id: null,
      ipads: null
    }
  ];
  error: SupabaseError | null = null;

  from(table: string) {
    if (table === "carts") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          const builder = {
            order: (column: string) => {
              this.calls.push({ table, action: "order", column });
              return {
                limit: () => Promise.resolve({ data: this.carts, error: this.error })
              };
            },
            eq: (column: string, value: string) => {
              this.calls.push({ table, action: "eq", column, payload: value });
              return {
                maybeSingle: () =>
                  Promise.resolve({
                    data: this.carts.find((cart) => cart.cart_code === value) ?? null,
                    error: this.error
                  })
              };
            }
          };
          return builder;
        }
      };
    }

    if (table === "ipads") {
      return {
        select: () => ({
          limit: () => Promise.resolve({ data: this.ipads, error: this.error })
        })
      };
    }

    if (table === "cart_status_snapshots") {
      return {
        select: () => ({
          order: () => ({
            limit: () => Promise.resolve({ data: this.snapshots, error: this.error })
          })
        })
      };
    }

    if (table === "ble_observations") {
      return {
        select: () => ({
          eq: (column: string, value: string) => {
            this.calls.push({ table, action: "eq", column, payload: value });
            return {
              order: () => ({
                limit: () => Promise.resolve({ data: this.observations, error: this.error })
              })
            };
          }
        })
      };
    }

    throw new Error(`Unexpected table ${table}`);
  }
}

function asDashboardSupabase(supabase: FakeSupabase): DashboardDataSupabase {
  return supabase as unknown as DashboardDataSupabase;
}

describe("dashboard data", () => {
  it("aggregates cart rows with latest snapshots and dashboard metrics", async () => {
    const supabase = new FakeSupabase();

    await expect(
      getDashboardSummary(asDashboardSupabase(supabase), {
        now: new Date("2026-06-26T04:02:00.000Z")
      })
    ).resolves.toMatchObject({
      metrics: {
        cartCount: 2,
        ipadCount: 4,
        scannerOnlineCount: 1,
        scannerOfflineCount: 1,
        suspectedMissingCount: 2,
        lastCalculatedAt: "2026-06-26T04:01:30.000Z"
      },
      carts: [
        {
          cart_code: "CART-01",
          expected_count: 2,
          likely_present_count: 1,
          suspected_missing_count: 1,
          unexpected_count: 1,
          status: "warning",
          scanner_online: true
        },
        {
          cart_code: "CART-02",
          expected_count: 1,
          likely_present_count: 0,
          suspected_missing_count: 1,
          status: "offline",
          scanner_online: false
        }
      ]
    });
  });

  it("uses scanner last_seen_at for live online state even when latest snapshot is offline", async () => {
    const supabase = new FakeSupabase();
    supabase.snapshots[0] = {
      ...supabase.snapshots[0],
      scanner_online: false,
      status: "offline",
      calculated_at: "2026-06-26T03:59:00.000Z"
    };

    await expect(
      getDashboardSummary(asDashboardSupabase(supabase), {
        now: new Date("2026-06-26T04:02:00.000Z")
      })
    ).resolves.toMatchObject({
      metrics: {
        scannerOnlineCount: 1,
        scannerOfflineCount: 1
      },
      carts: [
        {
          cart_code: "CART-01",
          scanner_online: true,
          status: "warning"
        },
        {
          cart_code: "CART-02",
          scanner_online: false,
          status: "offline"
        }
      ]
    });
  });

  it("loads a cart detail with expected iPads, scanner and recent observations", async () => {
    const supabase = new FakeSupabase();

    await expect(
      getDashboardCartDetail(asDashboardSupabase(supabase), "CART-01", {
        now: new Date("2026-06-26T04:02:00.000Z")
      })
    ).resolves.toMatchObject({
      cart: { cart_code: "CART-01", name: "第 1 車" },
      scanner: { scanner_code: "scanner-cart-01" },
      expectedIpads: [
        { display_name: "YZES_IPAD9_001", username: "01_學生01" },
        { display_name: "YZES_IPAD9_002", username: "01_學生02" }
      ],
      recentObservations: [
        {
          ble_name: "YZES_IPAD9_001",
          ble_address: "AA:BB:CC:DD:EE:01",
          matched_ipad: { display_name: "YZES_IPAD9_001", username: "01_學生01" }
        },
        {
          ble_name: null,
          ble_address: "AA:BB:CC:DD:EE:99",
          matched_ipad: null
        }
      ],
      ipadStatuses: [
        {
          display_name: "YZES_IPAD9_002",
          username: "01_學生02",
          status: "suspected_missing",
          last_seen_at: null,
          rssi: null,
          confidence: null,
          match_method: null,
          evidence_ble_name: null
        },
        {
          display_name: "YZES_IPAD9_001",
          username: "01_學生01",
          status: "suspected_present",
          last_seen_at: "2026-06-26T04:01:00.000Z",
          rssi: -61,
          confidence: 0.9,
          match_method: "display_name",
          evidence_ble_name: "YZES_IPAD9_001"
        }
      ]
    });
    expect(supabase.calls).toContainEqual({
      table: "ble_observations",
      action: "eq",
      column: "scanner_id",
      payload: "scanner-1"
    });
  });
});
