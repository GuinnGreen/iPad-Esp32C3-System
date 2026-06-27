import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AnomalyTable } from "../components/AnomalyTable";
import { CartStatusTable } from "../components/CartStatusTable";
import { ImportForm } from "../components/ImportForm";
import { IpadSearch } from "../components/IpadSearch";
import { Nav } from "../components/Nav";

describe("admin web UI components", () => {
  it("renders dense navigation and inventory tables without browser default forms", () => {
    const nav = renderToStaticMarkup(React.createElement(Nav));
    expect(nav).toContain("充電車總覽");
    expect(nav).toContain("搜尋 iPad");
    expect(nav).toContain("異常清單");
    expect(nav).toContain("匯入清單");

    const carts = renderToStaticMarkup(
      React.createElement(CartStatusTable, {
        carts: [
          {
            id: "cart-1",
            cart_code: "01",
            name: "第一車",
            sort_order: 1,
            is_required_inventory: true,
            ipad_count: 2,
            ipads: [],
            scanner: {
              id: "scanner-1",
              scanner_code: "scan-01",
              name: "第一車掃描器",
              last_seen_at: "2026-06-26T08:00:00.000Z",
              firmware_version: "0.1.0",
              is_active: true
            }
          }
        ]
      })
    );
    expect(carts).toContain("第一車");
    expect(carts).toContain("scan-01");
    expect(carts).toContain("2 台");
  });

  it("renders search, anomaly, and import surfaces with clear empty states", () => {
    const search = renderToStaticMarkup(React.createElement(IpadSearch, { query: "01", ipads: [] }));
    expect(search).toContain('name="q"');
    expect(search).toContain("沒有找到符合條件的 iPad");

    const anomalies = renderToStaticMarkup(React.createElement(AnomalyTable, { anomalies: [] }));
    expect(anomalies).toContain("目前沒有異常快照");

    const importForm = renderToStaticMarkup(React.createElement(ImportForm));
    expect(importForm).toContain('type="file"');
    expect(importForm).toContain("Jamf Pro 裝置清單 CSV");
    expect(importForm).toContain("預覽匯入");
    expect(importForm).toContain("套用匯入");
  });
});
