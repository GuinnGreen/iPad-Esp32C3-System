import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parseAssetCsv } from "../lib/assetImport";

const csv = `Display Name,Username,Wi-Fi MAC Address,IP Address,Asset Tag,Serial Number,OS Version,Bluetooth Low Energy Capability,Last Inventory Update,UDID,Device ID,Bluetooth MAC Address
YZES_IPAD9_001,01_學生01,60:95:BD:AA:AA:01,163.26.45.250,,STUDENT01,26.5,Capable,2026-06-24 01:06:44,student-udid-01, ,60:95:BD:BB:BB:01
YZES_IPAD9_028,教師_01,60:95:BD:AA:AA:02,163.26.45.250,,TEACHER01,26.5,Capable,2026-06-24 02:06:44,teacher-udid-01, ,60:95:BD:BB:BB:02
YZES_SPECIAL_001,漁光01,60:95:BD:AA:AA:03,163.26.45.250,,SPECIAL01,26.5,Capable,2026-06-24 03:06:44,special-udid-01, ,60:95:BD:BB:BB:03
YZES_SPECIAL_002,超級老師機,60:95:BD:AA:AA:04,163.26.45.250,,SPECIAL02,26.5,Capable,2026-06-24 04:06:44,special-udid-02, ,60:95:BD:BB:BB:04`;

describe("parseAssetCsv", () => {
  it("maps student and teacher usernames to CART-01", () => {
    const result = parseAssetCsv(csv);

    expect(result.errors).toEqual([]);
    expect(result.carts).toContainEqual({
      cartCode: "CART-01",
      name: "第 1 車",
      sortOrder: 1,
      isRequiredInventory: true
    });
    expect(result.ipads[0]).toMatchObject({
      displayName: "YZES_IPAD9_001",
      username: "01_學生01",
      role: "student",
      cartCode: "CART-01",
      seatLabel: "01",
      sourceLastInventoryUpdate: "2026-06-24T01:06:44+08:00"
    });
    expect(result.ipads[1]).toMatchObject({
      displayName: "YZES_IPAD9_028",
      username: "教師_01",
      role: "teacher",
      cartCode: "CART-01",
      seatLabel: "教師"
    });
  });

  it("imports unrecognized usernames as special devices without carts", () => {
    const result = parseAssetCsv(csv);

    expect(result.ipads.slice(2)).toEqual([
      expect.objectContaining({
        username: "漁光01",
        role: "special",
        cartCode: null,
        seatLabel: "漁光01"
      }),
      expect.objectContaining({
        username: "超級老師機",
        role: "special",
        cartCode: null,
        seatLabel: "超級老師機"
      })
    ]);
  });

  it("returns missing column errors", () => {
    const result = parseAssetCsv("Display Name,Username\nYZES_IPAD9_001,01_學生01");

    expect(result.errors).toContain("Missing required column: Wi-Fi MAC Address");
    expect(result.errors).toContain("Missing required column: Serial Number");
    expect(result.ipads).toEqual([]);
    expect(result.carts).toEqual([]);
  });

  it("returns duplicate identity errors", () => {
    const duplicateCsv = `${csv}
YZES_IPAD9_001,01_學生02,60:95:BD:AA:AA:05,163.26.45.250,,STUDENT01,26.5,Capable,2026-06-24 05:06:44,student-udid-01, ,60:95:BD:BB:BB:05`;

    const result = parseAssetCsv(duplicateCsv);

    expect(result.errors).toContain("Duplicate Display Name: YZES_IPAD9_001");
    expect(result.errors).toContain("Duplicate Serial Number: STUDENT01");
    expect(result.errors).toContain("Duplicate UDID: student-udid-01");
  });

  it("warns when required carts are empty or missing teacher devices", () => {
    const result = parseAssetCsv(csv);

    expect(result.warnings).not.toContain("Missing teacher iPad for CART-01");
    expect(result.warnings).toContain("No devices parsed for CART-02");
    expect(result.warnings).toContain("Missing teacher iPad for CART-02");
  });

  it("parses the real 502-device CSV into 17 carts without duplicate errors", () => {
    const realCsv = readFileSync(
      "/Users/guin/Downloads/502 Mobile Devices in 2024_502_iPad_all.csv",
      "utf8"
    );

    const result = parseAssetCsv(realCsv);

    expect(result.errors).toEqual([]);
    expect(result.ipads).toHaveLength(502);
    expect(result.carts).toHaveLength(17);
    expect(result.warnings).toEqual([]);
    expect(result.carts.map((cart) => cart.cartCode)).toEqual(
      Array.from({ length: 17 }, (_, index) => `CART-${String(index + 1).padStart(2, "0")}`)
    );

    for (let cartNumber = 1; cartNumber <= 17; cartNumber += 1) {
      expect(result.ipads).toContainEqual(
        expect.objectContaining({
          username: `教師_${String(cartNumber).padStart(2, "0")}`,
          role: "teacher",
          cartCode: `CART-${String(cartNumber).padStart(2, "0")}`,
          seatLabel: "教師"
        })
      );
    }

    expect(result.ipads).toContainEqual(
      expect.objectContaining({
        username: "漁光01",
        role: "special",
        cartCode: null
      })
    );
    expect(result.ipads.find((ipad) => ipad.username.startsWith("超級老師機"))).toEqual(
      expect.objectContaining({
        role: "special",
        cartCode: null
      })
    );
  });
});
