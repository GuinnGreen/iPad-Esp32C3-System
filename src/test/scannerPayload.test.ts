import { describe, expect, it } from "vitest";

import { parseHeartbeatPayload, parseObservationPayload } from "../lib/scannerPayload";

describe("scanner payload validation", () => {
  it("accepts a valid heartbeat", () => {
    expect(
      parseHeartbeatPayload({
        scanner_id: "scanner-cart-01",
        firmware_version: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      firmwareVersion: "0.1.0",
      timestamp: "2026-06-26T12:00:00+08:00"
    });
  });

  it("accepts valid observations and normalizes BLE identifiers", () => {
    const result = parseObservationPayload({
      scanner_id: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [
        {
          ble_name: " YZES_IPAD9_001 ",
          ble_address: " 60:95:bd:2b:bb:2a ",
          rssi: -61
        }
      ]
    });

    expect(result).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [
        {
          bleName: "YZES_IPAD9_001",
          bleAddress: "60:95:BD:2B:BB:2A",
          rssi: -61
        }
      ]
    });
  });

  it("rejects impossible RSSI values", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: "bad", ble_address: "aa", rssi: 1 }]
      })
    ).toThrow("Invalid scanner observation payload");
  });

  it("rejects observation rows without a usable BLE identifier", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: " ", ble_address: null, rssi: -55 }]
      })
    ).toThrow("Invalid scanner observation payload");
  });

  it("accepts an empty observations array", () => {
    expect(
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: []
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: []
    });
  });
});
