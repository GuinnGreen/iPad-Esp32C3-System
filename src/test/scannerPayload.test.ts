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

  it("rejects heartbeat timestamp without an offset", () => {
    expect(() =>
      parseHeartbeatPayload({
        scanner_id: "scanner-cart-01",
        firmware_version: "0.1.0",
        timestamp: "2026-06-26T12:00:00"
      })
    ).toThrow("Invalid scanner heartbeat payload");
  });

  it("rejects heartbeat scanner ids shorter than 3 characters", () => {
    expect(() =>
      parseHeartbeatPayload({
        scanner_id: "sc",
        firmware_version: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).toThrow("Invalid scanner heartbeat payload");
  });

  it("rejects heartbeat scanner ids that are only whitespace", () => {
    expect(() =>
      parseHeartbeatPayload({
        scanner_id: "   ",
        firmware_version: "0.1.0",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).toThrow("Invalid scanner heartbeat payload");
  });

  it("rejects heartbeat with an empty firmware version", () => {
    expect(() =>
      parseHeartbeatPayload({
        scanner_id: "scanner-cart-01",
        firmware_version: "",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).toThrow("Invalid scanner heartbeat payload");
  });

  it("rejects heartbeat firmware versions that are only whitespace", () => {
    expect(() =>
      parseHeartbeatPayload({
        scanner_id: "scanner-cart-01",
        firmware_version: "   ",
        timestamp: "2026-06-26T12:00:00+08:00"
      })
    ).toThrow("Invalid scanner heartbeat payload");
  });

  it("trims valid heartbeat scanner ids and firmware versions", () => {
    expect(
      parseHeartbeatPayload({
        scanner_id: " scanner-cart-01 ",
        firmware_version: " 0.1.0 ",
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

  it("rejects observation payload scanner ids that are only whitespace", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "   ",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: []
      })
    ).toThrow("Invalid scanner observation payload");
  });

  it("trims valid observation payload scanner ids", () => {
    expect(
      parseObservationPayload({
        scanner_id: " scanner-cart-01 ",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: []
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: []
    });
  });

  it("rejects observation payloads with more than 300 observations", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: Array.from({ length: 301 }, (_, index) => ({
          ble_name: `YZES_IPAD9_${index.toString().padStart(3, "0")}`,
          ble_address: null,
          rssi: -61
        }))
      })
    ).toThrow("Invalid scanner observation payload");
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

  it("rejects invalid BLE address syntax", () => {
    for (const bleAddress of ["aa", "not-an-address", "60:95:BD:2B:BB"]) {
      expect(() =>
        parseObservationPayload({
          scanner_id: "scanner-cart-01",
          timestamp: "2026-06-26T12:00:00+08:00",
          observations: [{ ble_name: "YZES_IPAD9_001", ble_address: bleAddress, rssi: -61 }]
        })
      ).toThrow("Invalid scanner observation payload");
    }
  });

  it("normalizes valid lower-case BLE addresses to uppercase", () => {
    expect(
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: "YZES_IPAD9_001", ble_address: "aa:bb:cc:dd:ee:ff", rssi: -61 }]
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [{ bleName: "YZES_IPAD9_001", bleAddress: "AA:BB:CC:DD:EE:FF", rssi: -61 }]
    });
  });

  it("normalizes blank BLE addresses to null when the name remains usable", () => {
    expect(
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: "YZES_IPAD9_001", ble_address: " ", rssi: -61 }]
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [{ bleName: "YZES_IPAD9_001", bleAddress: null, rssi: -61 }]
    });
  });

  it("accepts RSSI at the lower bound", () => {
    expect(
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: "YZES_IPAD9_001", ble_address: null, rssi: -127 }]
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [{ bleName: "YZES_IPAD9_001", bleAddress: null, rssi: -127 }]
    });
  });

  it("rejects non-integer RSSI values", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: "YZES_IPAD9_001", ble_address: null, rssi: -61.5 }]
      })
    ).toThrow("Invalid scanner observation payload");
  });

  it("normalizes blank BLE names to null when the address remains usable", () => {
    expect(
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00+08:00",
        observations: [{ ble_name: " ", ble_address: " 60:95:bd:2b:bb:2a ", rssi: -61 }]
      })
    ).toEqual({
      scannerId: "scanner-cart-01",
      timestamp: "2026-06-26T12:00:00+08:00",
      observations: [{ bleName: null, bleAddress: "60:95:BD:2B:BB:2A", rssi: -61 }]
    });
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

  it("rejects observation timestamp without an offset", () => {
    expect(() =>
      parseObservationPayload({
        scanner_id: "scanner-cart-01",
        timestamp: "2026-06-26T12:00:00",
        observations: [{ ble_name: "YZES_IPAD9_001", ble_address: null, rssi: -55 }]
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
