import { describe, expect, it } from "vitest";

import { createScannerTokenHash } from "../lib/scannerAuth";
import {
  handleScannerHeartbeat,
  handleScannerObservations,
  ScannerIngestionError,
  type ScannerIngestionSupabase
} from "../lib/scannerIngestion";

type SupabaseError = { message: string; details?: string; hint?: string; code?: string };
type ScannerRow = { id: string; token_hash: string; is_active: boolean };
type IpadRow = { id: string; display_name: string };

class FakeSupabase {
  readonly calls: Array<{ table: string; action: string; payload?: unknown; column?: string; values?: string[] }> = [];
  scanner: ScannerRow | null = null;
  ipads: IpadRow[] = [];
  scannerSelectError: SupabaseError | null = null;
  ipadSelectError: SupabaseError | null = null;
  observationInsertError: SupabaseError | null = null;
  scannerUpdateError: SupabaseError | null = null;

  from(table: "scanners" | "ipads" | "ble_observations") {
    if (table === "scanners") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          return {
            eq: (column: string, value: string) => {
              this.calls.push({ table, action: "eq", payload: value });
              return {
                maybeSingle: () =>
                  Promise.resolve({
                    data: this.scanner,
                    error: this.scannerSelectError
                  })
              };
            }
          };
        },
        update: (payload: Record<string, unknown>) => {
          this.calls.push({ table, action: "update", payload });
          return {
            eq: (column: string, value: string) => {
              this.calls.push({ table, action: "eq", payload: value });
              return Promise.resolve({
                data: null,
                error: this.scannerUpdateError
              });
            }
          };
        }
      };
    }

    if (table === "ipads") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          return {
            in: (column: string, values: string[]) => {
              this.calls.push({ table, action: "in", column, values });
              return Promise.resolve({
                data: this.ipads.filter((ipad) => values.includes(ipad.display_name)),
                error: this.ipadSelectError
              });
            }
          };
        }
      };
    }

    return {
      insert: (payload: Record<string, unknown>[]) => {
        this.calls.push({ table, action: "insert", payload });
        return Promise.resolve({
          data: null,
          error: this.observationInsertError
        });
      }
    };
  }
}

const pepper = "scanner-pepper";
const token = "scanner-token";

async function registeredSupabase(): Promise<FakeSupabase> {
  const supabase = new FakeSupabase();
  supabase.scanner = {
    id: "scanner-uuid",
    token_hash: await createScannerTokenHash(token, pepper),
    is_active: true
  };
  return supabase;
}

function asScannerSupabase(supabase: FakeSupabase): ScannerIngestionSupabase {
  return supabase as unknown as ScannerIngestionSupabase;
}

describe("scanner ingestion", () => {
  it("updates heartbeat firmware and last seen after scanner token verification", async () => {
    const supabase = await registeredSupabase();

    await expect(
      handleScannerHeartbeat(asScannerSupabase(supabase), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        firmwareVersion: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).resolves.toEqual({ ok: true });

    expect(supabase.calls).toContainEqual({
      table: "scanners",
      action: "update",
      payload: {
        firmware_version: "0.1.0",
        last_seen_at: "2026-06-26T12:00:00+08:00"
      }
    });
  });

  it("reports scanner token pepper misconfiguration instead of silently rejecting every scanner", async () => {
    const supabase = await registeredSupabase();

    await expect(
      handleScannerHeartbeat(asScannerSupabase(supabase), `Bearer ${token}`, "   ", {
        scannerId: "scanner-cart-01",
        firmwareVersion: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).rejects.toMatchObject({
      status: 500,
      message: "SCANNER_TOKEN_PEPPER is required"
    });
  });

  it("accepts empty observation batches without querying ipads or inserting rows", async () => {
    const supabase = await registeredSupabase();

    await expect(
      handleScannerObservations(asScannerSupabase(supabase), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: []
      })
    ).resolves.toEqual({ ok: true, inserted: 0 });

    expect(supabase.calls.some((call) => call.table === "ipads")).toBe(false);
    expect(supabase.calls.some((call) => call.table === "ble_observations")).toBe(false);
    expect(supabase.calls).toContainEqual({
      table: "scanners",
      action: "update",
      payload: { last_seen_at: "2026-06-26T12:00:00+08:00" }
    });
  });

  it("deduplicates display names, updates last seen, and inserts matched and unknown observations", async () => {
    const supabase = await registeredSupabase();
    supabase.ipads = [{ id: "ipad-1", display_name: "YZES_IPAD9_001" }];

    await expect(
      handleScannerObservations(asScannerSupabase(supabase), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [
          { bleName: "YZES_IPAD9_001", bleAddress: "AA:BB:CC:DD:EE:01", rssi: -61 },
          { bleName: "YZES_IPAD9_001", bleAddress: "AA:BB:CC:DD:EE:02", rssi: -62 },
          { bleName: "UNKNOWN_IPAD", bleAddress: null, rssi: -80 }
        ]
      })
    ).resolves.toEqual({ ok: true, inserted: 3 });

    expect(supabase.calls).toContainEqual({
      table: "ipads",
      action: "in",
      column: "display_name",
      values: ["YZES_IPAD9_001", "UNKNOWN_IPAD"]
    });
    expect(supabase.calls).toContainEqual({
      table: "ble_observations",
      action: "insert",
      payload: [
        {
          scanner_id: "scanner-uuid",
          observed_at: "2026-06-26T12:00:00+08:00",
          ble_name: "YZES_IPAD9_001",
          ble_address: "AA:BB:CC:DD:EE:01",
          rssi: -61,
          raw_payload: {
            normalized: true,
            ble_name: "YZES_IPAD9_001",
            ble_address: "AA:BB:CC:DD:EE:01",
            rssi: -61
          },
          matched_ipad_id: "ipad-1",
          match_method: "display_name",
          confidence: 0.9
        },
        expect.objectContaining({
          ble_name: "YZES_IPAD9_001",
          matched_ipad_id: "ipad-1",
          match_method: "display_name",
          confidence: 0.9
        }),
        expect.objectContaining({
          ble_name: "UNKNOWN_IPAD",
          matched_ipad_id: null,
          match_method: "unknown",
          confidence: 0
        })
      ]
    });
    const updateCallIndex = supabase.calls.findIndex(
      (call) =>
        call.table === "scanners" &&
        call.action === "update" &&
        JSON.stringify(call.payload) === JSON.stringify({ last_seen_at: "2026-06-26T12:00:00+08:00" })
    );
    const insertCallIndex = supabase.calls.findIndex(
      (call) => call.table === "ble_observations" && call.action === "insert"
    );
    expect(updateCallIndex).toBeGreaterThan(-1);
    expect(insertCallIndex).toBeGreaterThan(-1);
    expect(updateCallIndex).toBeLessThan(insertCallIndex);
  });

  it("turns inactive scanners into the registered-scanner 404 error", async () => {
    const supabase = await registeredSupabase();
    supabase.scanner = { ...supabase.scanner!, is_active: false };

    await expect(
      handleScannerObservations(asScannerSupabase(supabase), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: []
      })
    ).rejects.toBeInstanceOf(ScannerIngestionError);
    await expect(
      handleScannerObservations(asScannerSupabase(supabase), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: []
      })
    ).rejects.toMatchObject({
      status: 404,
      message: "Scanner not registered"
    });
  });

  it("does not ignore Supabase insert or scanner update errors", async () => {
    const insertFailure = await registeredSupabase();
    insertFailure.observationInsertError = { message: "insert denied" };

    await expect(
      handleScannerObservations(asScannerSupabase(insertFailure), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ bleName: "UNKNOWN_IPAD", bleAddress: null, rssi: -80 }]
      })
    ).rejects.toThrow("Supabase insert ble_observations failed: insert denied");

    const updateFailure = await registeredSupabase();
    updateFailure.scannerUpdateError = { message: "update denied" };

    await expect(
      handleScannerHeartbeat(asScannerSupabase(updateFailure), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        firmwareVersion: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).rejects.toThrow("Supabase update scanner failed: update denied");
  });

  it("does not insert observations when scanner last seen update fails", async () => {
    const supabase = await registeredSupabase();
    supabase.scannerUpdateError = { message: "update denied" };

    await expect(
      handleScannerObservations(asScannerSupabase(supabase), `Bearer ${token}`, pepper, {
        scannerId: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ bleName: "UNKNOWN_IPAD", bleAddress: null, rssi: -80 }]
      })
    ).rejects.toThrow("Supabase update scanner failed: update denied");

    expect(supabase.calls.some((call) => call.table === "ble_observations" && call.action === "insert")).toBe(false);
  });
});
