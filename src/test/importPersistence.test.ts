import { describe, expect, it } from "vitest";

import type { ImportPreview } from "../lib/assetImport";
import { persistImportPreview } from "../lib/importPersistence";

type QueryResult<T> = Promise<{ data: T; error: null } | { data: null; error: { message: string } }>;

class FakeSupabase {
  readonly calls: Array<{ table: string; action: string; payload?: unknown; options?: unknown }> = [];
  private readonly cartRows: Record<string, unknown>[] = [
    { id: "cart-1", cart_code: "CART-01" },
    { id: "cart-2", cart_code: "CART-02" }
  ];

  from(table: string) {
    return {
      upsert: (payload: unknown, options?: unknown) => {
        this.calls.push({ table, action: "upsert", payload, options });
        return {
          select: (): QueryResult<Record<string, unknown>[]> => {
            if (table === "carts") {
              return Promise.resolve({ data: this.cartRows, error: null });
            }

            return Promise.resolve({ data: [] as Record<string, unknown>[], error: null });
          }
        };
      },
      select: (columns: string) => {
        this.calls.push({ table, action: "select", payload: columns });
        return {
          in: (_column: string, _values: string[]): QueryResult<typeof this.cartRows> =>
            Promise.resolve({ data: this.cartRows, error: null })
        };
      }
    };
  }
}

const preview: ImportPreview = {
  carts: [
    { cartCode: "CART-01", name: "第 1 車", sortOrder: 1, isRequiredInventory: true },
    { cartCode: "CART-02", name: "第 2 車", sortOrder: 2, isRequiredInventory: true }
  ],
  ipads: [
    {
      displayName: "YZES_IPAD9_001",
      username: "01_學生01",
      role: "student",
      cartCode: "CART-01",
      seatLabel: "01",
      serialNumber: "STUDENT01",
      udid: "student-udid-01",
      wifiMac: "60:95:BD:AA:AA:01",
      bluetoothMac: "60:95:BD:BB:BB:01",
      osVersion: "26.5",
      bleCapability: "Capable",
      sourceLastInventoryUpdate: "2026-06-24T01:06:44+08:00"
    },
    {
      displayName: "YZES_SPECIAL_001",
      username: "漁光01",
      role: "special",
      cartCode: null,
      seatLabel: "漁光01",
      serialNumber: "SPECIAL01",
      udid: "special-udid-01",
      wifiMac: "60:95:BD:AA:AA:03",
      bluetoothMac: "60:95:BD:BB:BB:03",
      osVersion: "26.5",
      bleCapability: "Capable",
      sourceLastInventoryUpdate: "2026-06-24T03:06:44+08:00"
    }
  ],
  errors: [],
  warnings: []
};

describe("persistImportPreview", () => {
  it("rejects previews that still have validation errors", async () => {
    const supabase = new FakeSupabase();

    await expect(
      persistImportPreview(supabase, { ...preview, errors: ["Duplicate Serial Number: A"] })
    ).rejects.toThrow("Cannot apply import with validation errors");
    expect(supabase.calls).toEqual([]);
  });

  it("upserts carts by cart_code and ipads by serial_number using snake_case columns", async () => {
    const supabase = new FakeSupabase();

    await expect(persistImportPreview(supabase, preview)).resolves.toEqual({
      cartCount: 2,
      ipadCount: 2
    });

    expect(supabase.calls[0]).toMatchObject({
      table: "carts",
      action: "upsert",
      options: { onConflict: "cart_code" }
    });
    expect(supabase.calls[0].payload).toEqual([
      {
        cart_code: "CART-01",
        name: "第 1 車",
        sort_order: 1,
        is_required_inventory: true
      },
      {
        cart_code: "CART-02",
        name: "第 2 車",
        sort_order: 2,
        is_required_inventory: true
      }
    ]);

    expect(supabase.calls[2]).toMatchObject({
      table: "ipads",
      action: "upsert",
      options: { onConflict: "serial_number" }
    });
    expect(supabase.calls[2].payload).toEqual([
      {
        display_name: "YZES_IPAD9_001",
        username: "01_學生01",
        role: "student",
        cart_id: "cart-1",
        seat_label: "01",
        serial_number: "STUDENT01",
        udid: "student-udid-01",
        wifi_mac: "60:95:BD:AA:AA:01",
        bluetooth_mac: "60:95:BD:BB:BB:01",
        os_version: "26.5",
        ble_capability: "Capable",
        source_last_inventory_update: "2026-06-24T01:06:44+08:00"
      },
      expect.objectContaining({
        display_name: "YZES_SPECIAL_001",
        role: "special",
        cart_id: null,
        serial_number: "SPECIAL01"
      })
    ]);
  });
});
