import { describe, expect, it } from "vitest";

import { calculateCartStatus, type CartStatusInput } from "../lib/cartStatus";

const now = new Date("2026-06-26T12:00:00+08:00");

const baseInput: CartStatusInput = {
  now,
  cartCode: "CART-01",
  expectedIpads: [],
  scannerLastSeenAt: new Date("2026-06-26T11:59:30+08:00"),
  observations: []
};

describe("calculateCartStatus", () => {
  it("marks missing and unexpected devices as suspected", () => {
    const result = calculateCartStatus({
      ...baseInput,
      expectedIpads: [
        { id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" },
        { id: "ipad-2", displayName: "YZES_IPAD9_028", role: "teacher" }
      ],
      observations: [
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -61,
          observedAt: new Date("2026-06-26T11:59:00+08:00"),
          confidence: 0.9
        },
        {
          matchedIpadId: null,
          bleName: "UNKNOWN",
          rssi: -55,
          observedAt: new Date("2026-06-26T11:59:10+08:00"),
          confidence: 0
        }
      ]
    });

    expect(result).toMatchObject({
      cartCode: "CART-01",
      expectedCount: 2,
      likelyPresentCount: 1,
      suspectedMissingCount: 1,
      unexpectedCount: 1,
      scannerOnline: true,
      status: "warning"
    });
    expect(result.details.likelyPresent).toEqual(["YZES_IPAD9_001"]);
    expect(result.details.suspectedMissing).toEqual(["YZES_IPAD9_028"]);
    expect(result.details.unexpectedBleNames).toEqual(["UNKNOWN"]);
  });

  it("marks scanners offline when last seen time is null", () => {
    const result = calculateCartStatus({
      ...baseInput,
      scannerLastSeenAt: null
    });

    expect(result.scannerOnline).toBe(false);
    expect(result.status).toBe("offline");
  });

  it("marks scanners offline when last seen time is older than the threshold", () => {
    const result = calculateCartStatus({
      ...baseInput,
      scannerLastSeenAt: new Date("2026-06-26T11:57:59+08:00")
    });

    expect(result.scannerOnline).toBe(false);
    expect(result.status).toBe("offline");
  });

  it("keeps scanners online when last seen time is exactly at the threshold", () => {
    const result = calculateCartStatus({
      ...baseInput,
      scannerLastSeenAt: new Date("2026-06-26T11:58:00+08:00")
    });

    expect(result.scannerOnline).toBe(true);
    expect(result.status).toBe("normal");
  });

  it("marks scanners offline when last seen time is in the future", () => {
    const result = calculateCartStatus({
      ...baseInput,
      scannerLastSeenAt: new Date("2026-06-26T12:00:01+08:00")
    });

    expect(result.scannerOnline).toBe(false);
    expect(result.status).toBe("offline");
  });

  it("counts duplicate observations for the same expected iPad once", () => {
    const result = calculateCartStatus({
      ...baseInput,
      expectedIpads: [{ id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" }],
      observations: [
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -60,
          observedAt: new Date("2026-06-26T11:59:00+08:00"),
          confidence: 0.8
        },
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -58,
          observedAt: new Date("2026-06-26T11:59:30+08:00"),
          confidence: 0.9
        }
      ]
    });

    expect(result.likelyPresentCount).toBe(1);
    expect(result.suspectedMissingCount).toBe(0);
    expect(result.status).toBe("normal");
  });

  it("ignores observations outside the present window", () => {
    const result = calculateCartStatus({
      ...baseInput,
      expectedIpads: [{ id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" }],
      observations: [
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -60,
          observedAt: new Date("2026-06-26T11:54:59+08:00"),
          confidence: 0.9
        },
        {
          matchedIpadId: null,
          bleName: "UNKNOWN",
          rssi: -60,
          observedAt: new Date("2026-06-26T11:54:59+08:00"),
          confidence: 0
        }
      ]
    });

    expect(result.likelyPresentCount).toBe(0);
    expect(result.suspectedMissingCount).toBe(1);
    expect(result.unexpectedCount).toBe(0);
    expect(result.status).toBe("warning");
  });

  it("ignores observations from the future", () => {
    const result = calculateCartStatus({
      ...baseInput,
      expectedIpads: [{ id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" }],
      observations: [
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -60,
          observedAt: new Date("2026-06-26T12:00:01+08:00"),
          confidence: 0.9
        },
        {
          matchedIpadId: null,
          bleName: "UNKNOWN",
          rssi: -60,
          observedAt: new Date("2026-06-26T12:00:01+08:00"),
          confidence: 0
        }
      ]
    });

    expect(result.likelyPresentCount).toBe(0);
    expect(result.suspectedMissingCount).toBe(1);
    expect(result.unexpectedCount).toBe(0);
    expect(result.details.unexpectedBleNames).toEqual([]);
    expect(result.status).toBe("warning");
  });

  it("requires at least 0.5 confidence for present evidence", () => {
    const result = calculateCartStatus({
      ...baseInput,
      expectedIpads: [{ id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" }],
      observations: [
        {
          matchedIpadId: "ipad-1",
          bleName: "YZES_IPAD9_001",
          rssi: -60,
          observedAt: new Date("2026-06-26T11:59:00+08:00"),
          confidence: 0.49
        }
      ]
    });

    expect(result.likelyPresentCount).toBe(0);
    expect(result.suspectedMissingCount).toBe(1);
  });

  it("reports matched observations for devices outside this cart as misplaced", () => {
    const result = calculateCartStatus({
      ...baseInput,
      expectedIpads: [{ id: "ipad-1", displayName: "YZES_IPAD9_001", role: "student" }],
      observations: [
        {
          matchedIpadId: "ipad-99",
          bleName: "YZES_IPAD9_099",
          rssi: -60,
          observedAt: new Date("2026-06-26T11:59:00+08:00"),
          confidence: 0.9
        }
      ]
    });

    expect(result.likelyPresentCount).toBe(0);
    expect(result.suspectedMissingCount).toBe(1);
    expect(result.unexpectedCount).toBe(1);
    expect(result.status).toBe("warning");
    expect(result.details.likelyPresent).toEqual([]);
    expect(result.details.misplacedIpads).toEqual(["YZES_IPAD9_099"]);
    expect(result.details.unexpectedBleNames).toEqual([]);
  });

  it("counts unique recent unmatched BLE names and uses unknown for null names", () => {
    const result = calculateCartStatus({
      ...baseInput,
      observations: [
        {
          matchedIpadId: null,
          bleName: "UNKNOWN",
          rssi: -60,
          observedAt: new Date("2026-06-26T11:59:00+08:00"),
          confidence: 0
        },
        {
          matchedIpadId: null,
          bleName: "UNKNOWN",
          rssi: -61,
          observedAt: new Date("2026-06-26T11:59:30+08:00"),
          confidence: 0
        },
        {
          matchedIpadId: null,
          bleName: null,
          rssi: -62,
          observedAt: new Date("2026-06-26T11:59:45+08:00"),
          confidence: 0
        }
      ]
    });

    expect(result.unexpectedCount).toBe(2);
    expect(result.details.unexpectedBleNames).toEqual(["UNKNOWN", "unknown"]);
    expect(result.status).toBe("warning");
  });

  it("reports normal for an online scanner with no expected iPads and no observations", () => {
    const result = calculateCartStatus(baseInput);

    expect(result).toMatchObject({
      expectedCount: 0,
      likelyPresentCount: 0,
      suspectedMissingCount: 0,
      unexpectedCount: 0,
      scannerOnline: true,
      status: "normal"
    });
  });
});
