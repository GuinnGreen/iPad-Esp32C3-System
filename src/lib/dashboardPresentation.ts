type SlotLabelInput = {
  display_name: string;
  username: string;
  role: string;
};

type SortableIpad = {
  display_name: string;
  status: "suspected_present" | "suspected_missing";
};

export type DashboardViewMode = "overview" | "detail";

export function getIpadSlotLabel(ipad: SlotLabelInput): string {
  if (ipad.role === "teacher") {
    const teacherNumber = ipad.username.match(/(\d+)$/)?.[1] ?? ipad.display_name.match(/(\d+)$/)?.[1] ?? "";
    return `T${teacherNumber.padStart(2, "0")}`;
  }

  const deviceNumber = ipad.display_name.match(/(\d+)$/)?.[1];
  return deviceNumber ? deviceNumber.padStart(3, "0") : ipad.display_name;
}

export function sortIpadSlots<T extends SortableIpad>(ipads: T[]): T[] {
  return [...ipads].sort((left, right) => {
    if (left.status !== right.status) {
      return left.status === "suspected_missing" ? -1 : 1;
    }
    return left.display_name.localeCompare(right.display_name, "zh-Hant");
  });
}

export function getDashboardStageTransform(viewMode: DashboardViewMode): string {
  return viewMode === "detail" ? "translateX(-50%)" : "translateX(0%)";
}
