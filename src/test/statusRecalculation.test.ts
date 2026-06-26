import { describe, expect, it } from "vitest";

import {
  recalculateCartStatuses,
  type StatusRecalculationSupabase
} from "../lib/statusRecalculation";

type SupabaseError = { message: string; details?: string; hint?: string; code?: string };

class FakeSupabase {
  readonly calls: Array<{
    table: string;
    action: string;
    payload?: unknown;
    column?: string;
    value?: string | number;
  }> = [];
  carts = [
    {
      id: "cart-1",
      cart_code: "CART-01",
      name: "第 1 車",
      sort_order: 1,
      is_required_inventory: true,
      ipads: [
        { id: "ipad-1", display_name: "YZES_IPAD9_001", role: "student" },
        { id: "ipad-2", display_name: "YZES_IPAD9_002", role: "student" }
      ],
      scanners: [
        {
          id: "scanner-1",
          scanner_code: "scanner-cart-01",
          last_seen_at: "2026-06-26T12:00:30+08:00",
          is_active: true
        }
      ]
    }
  ];
  observations = [
    {
      matched_ipad_id: "ipad-1",
      ble_name: "YZES_IPAD9_001",
      rssi: -60,
      observed_at: "2026-06-26T12:00:00+08:00",
      confidence: 0.9
    },
    {
      matched_ipad_id: null,
      ble_name: "UNKNOWN_IPAD",
      rssi: -82,
      observed_at: "2026-06-26T12:00:00+08:00",
      confidence: 0
    }
  ];
  cartSelectError: SupabaseError | null = null;
  observationSelectError: SupabaseError | null = null;
  snapshotInsertError: SupabaseError | null = null;

  from(table: string) {
    if (table === "carts") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          return {
            order: (column: string, options?: unknown) => {
              this.calls.push({ table, action: "order", column, payload: options });
              return {
                limit: (value: number) => {
                  this.calls.push({ table, action: "limit", value });
                  return Promise.resolve({ data: this.carts, error: this.cartSelectError });
                }
              };
            }
          };
        }
      };
    }

    if (table === "ble_observations") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          return {
            eq: (column: string, value: string) => {
              this.calls.push({ table, action: "eq", column, value });
              return {
                gte: (gteColumn: string, gteValue: string) => {
                  this.calls.push({ table, action: "gte", column: gteColumn, value: gteValue });
                  return {
                    order: (orderColumn: string, options?: unknown) => {
                      this.calls.push({ table, action: "order", column: orderColumn, payload: options });
                      return {
                        limit: (limitValue: number) => {
                          this.calls.push({ table, action: "limit", value: limitValue });
                          return Promise.resolve({
                            data: this.observations,
                            error: this.observationSelectError
                          });
                        }
                      };
                    }
                  };
                }
              };
            }
          };
        }
      };
    }

    if (table === "cart_status_snapshots") {
      return {
        insert: (payload: unknown) => {
          this.calls.push({ table, action: "insert", payload });
          return Promise.resolve({ data: null, error: this.snapshotInsertError });
        }
      };
    }

    throw new Error(`Unexpected table ${table}`);
  }
}

function asStatusSupabase(supabase: FakeSupabase): StatusRecalculationSupabase {
  return supabase as unknown as StatusRecalculationSupabase;
}

describe("recalculateCartStatuses", () => {
  it("writes cart status snapshots from expected iPads and recent BLE observations", async () => {
    const supabase = new FakeSupabase();

    await expect(
      recalculateCartStatuses(asStatusSupabase(supabase), {
        now: new Date("2026-06-26T12:01:00+08:00")
      })
    ).resolves.toEqual({
      calculatedAt: "2026-06-26T04:01:00.000Z",
      cartCount: 1,
      snapshotCount: 1
    });

    expect(supabase.calls).toContainEqual({
      table: "ble_observations",
      action: "eq",
      column: "scanner_id",
      value: "scanner-1"
    });
    expect(supabase.calls).toContainEqual({
      table: "cart_status_snapshots",
      action: "insert",
      payload: [
        {
          cart_id: "cart-1",
          calculated_at: "2026-06-26T04:01:00.000Z",
          expected_count: 2,
          likely_present_count: 1,
          suspected_missing_count: 1,
          unexpected_count: 1,
          scanner_online: true,
          status: "warning",
          details: {
            suspectedMissing: ["YZES_IPAD9_002"],
            likelyPresent: ["YZES_IPAD9_001"],
            unexpectedBleNames: ["UNKNOWN_IPAD"],
            misplacedIpads: []
          }
        }
      ]
    });
  });

  it("accepts Supabase single-object scanner relations when recalculating", async () => {
    const supabase = new FakeSupabase();
    supabase.carts = [
      {
        ...supabase.carts[0],
        scanners: {
          id: "scanner-1",
          scanner_code: "scanner-cart-01",
          last_seen_at: "2026-06-26T12:00:30+08:00",
          is_active: true
        } as never
      }
    ];

    await recalculateCartStatuses(asStatusSupabase(supabase), {
      now: new Date("2026-06-26T12:01:00+08:00")
    });

    expect(supabase.calls).toContainEqual({
      table: "cart_status_snapshots",
      action: "insert",
      payload: [
        expect.objectContaining({
          scanner_online: true,
          status: "warning"
        })
      ]
    });
  });
});
