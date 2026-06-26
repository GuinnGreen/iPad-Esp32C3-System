import { describe, expect, it } from "vitest";

import { getDashboardStageTransform, getIpadSlotLabel, sortIpadSlots } from "../lib/dashboardPresentation";

describe("dashboard presentation helpers", () => {
  it("formats compact slot labels for student and teacher iPads", () => {
    expect(getIpadSlotLabel({ display_name: "YZES_IPAD9_001", username: "01_學生01", role: "student" })).toBe("001");
    expect(getIpadSlotLabel({ display_name: "YZES_IPAD9_028", username: "教師_01", role: "teacher" })).toBe("T01");
  });

  it("sorts missing iPads first and then by display name", () => {
    const sorted = sortIpadSlots([
      { display_name: "YZES_IPAD9_003", status: "suspected_present" },
      { display_name: "YZES_IPAD9_002", status: "suspected_missing" },
      { display_name: "YZES_IPAD9_001", status: "suspected_missing" }
    ]);

    expect(sorted.map((ipad) => ipad.display_name)).toEqual(["YZES_IPAD9_001", "YZES_IPAD9_002", "YZES_IPAD9_003"]);
  });

  it("maps dashboard drill-in view modes to stage transforms", () => {
    expect(getDashboardStageTransform("overview")).toBe("translateX(0%)");
    expect(getDashboardStageTransform("detail")).toBe("translateX(-50%)");
  });
});
