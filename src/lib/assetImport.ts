import Papa from "papaparse";

export type ImportedCart = {
  cartCode: string;
  name: string;
  sortOrder: number;
  isRequiredInventory: boolean;
};

export type ImportedIpad = {
  displayName: string;
  username: string;
  role: "student" | "teacher" | "special";
  cartCode: string | null;
  seatLabel: string | null;
  serialNumber: string;
  udid: string;
  wifiMac: string;
  bluetoothMac: string;
  osVersion: string;
  bleCapability: string;
  sourceLastInventoryUpdate: string;
};

export type ImportPreview = {
  carts: ImportedCart[];
  ipads: ImportedIpad[];
  errors: string[];
  warnings: string[];
};

type RawAssetRow = Record<(typeof REQUIRED_COLUMNS)[number], string>;

type UsernameParseResult = Pick<ImportedIpad, "role" | "cartCode" | "seatLabel"> & {
  sortOrder: number | null;
};

const REQUIRED_COLUMNS = [
  "Display Name",
  "Username",
  "Wi-Fi MAC Address",
  "Serial Number",
  "OS Version",
  "Bluetooth Low Energy Capability",
  "Last Inventory Update",
  "UDID",
  "Bluetooth MAC Address"
] as const;

const REQUIRED_CART_COUNT = 17;

export function parseAssetCsv(csvText: string): ImportPreview {
  const parsed = Papa.parse<RawAssetRow>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim()
  });

  const errors: string[] = [];
  const warnings: string[] = [];
  const fields = parsed.meta.fields ?? [];

  for (const column of REQUIRED_COLUMNS) {
    if (!fields.includes(column)) {
      errors.push(`Missing required column: ${column}`);
    }
  }

  for (const error of parsed.errors) {
    errors.push(`CSV parse error on row ${error.row}: ${error.message}`);
  }

  if (errors.some((error) => error.startsWith("Missing required column:"))) {
    return { carts: [], ipads: [], errors, warnings };
  }

  const seenDisplayNames = new Set<string>();
  const seenUsernames = new Set<string>();
  const seenSerials = new Set<string>();
  const seenUdids = new Set<string>();
  const cartMap = new Map<string, ImportedCart>();
  const ipads: ImportedIpad[] = [];

  for (const row of parsed.data) {
    const displayName = clean(row["Display Name"]);
    const username = clean(row.Username);
    const serialNumber = clean(row["Serial Number"]);
    const udid = clean(row.UDID);

    addDuplicateError(errors, seenDisplayNames, displayName, "Display Name");
    addDuplicateError(errors, seenUsernames, username, "Username");
    addDuplicateError(errors, seenSerials, serialNumber, "Serial Number");
    addDuplicateError(errors, seenUdids, udid, "UDID");

    const usernameInfo = parseUsername(username);
    if (usernameInfo.cartCode !== null && usernameInfo.sortOrder !== null) {
      cartMap.set(usernameInfo.cartCode, {
        cartCode: usernameInfo.cartCode,
        name: `第 ${usernameInfo.sortOrder} 車`,
        sortOrder: usernameInfo.sortOrder,
        isRequiredInventory: true
      });
    }

    ipads.push({
      displayName,
      username,
      role: usernameInfo.role,
      cartCode: usernameInfo.cartCode,
      seatLabel: usernameInfo.seatLabel,
      serialNumber,
      udid,
      wifiMac: clean(row["Wi-Fi MAC Address"]),
      bluetoothMac: clean(row["Bluetooth MAC Address"]),
      osVersion: clean(row["OS Version"]),
      bleCapability: clean(row["Bluetooth Low Energy Capability"]),
      sourceLastInventoryUpdate: normalizeTaiwanTimestamp(clean(row["Last Inventory Update"]))
    });
  }

  const carts = Array.from(cartMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  for (let cartNumber = 1; cartNumber <= REQUIRED_CART_COUNT; cartNumber += 1) {
    const cartCode = formatCartCode(cartNumber);
    if (!ipads.some((ipad) => ipad.cartCode === cartCode)) {
      warnings.push(`No devices parsed for ${cartCode}`);
    }
    if (!ipads.some((ipad) => ipad.username === `教師_${String(cartNumber).padStart(2, "0")}`)) {
      warnings.push(`Missing teacher iPad for ${cartCode}`);
    }
  }

  return { carts, ipads, errors, warnings };
}

function parseUsername(username: string): UsernameParseResult {
  const studentMatch = username.match(/^(\d{2})_學生(\d{2})$/);
  if (studentMatch) {
    const cartNumber = Number(studentMatch[1]);
    return {
      role: "student",
      cartCode: formatCartCode(cartNumber),
      seatLabel: studentMatch[2],
      sortOrder: cartNumber
    };
  }

  const teacherMatch = username.match(/^教師_(\d{2})$/);
  if (teacherMatch) {
    const cartNumber = Number(teacherMatch[1]);
    return {
      role: "teacher",
      cartCode: formatCartCode(cartNumber),
      seatLabel: "教師",
      sortOrder: cartNumber
    };
  }

  return {
    role: "special",
    cartCode: null,
    seatLabel: username,
    sortOrder: null
  };
}

function addDuplicateError(
  errors: string[],
  seen: Set<string>,
  value: string,
  label: string
): void {
  if (value.length === 0) {
    errors.push(`Missing ${label}`);
    return;
  }

  if (seen.has(value)) {
    errors.push(`Duplicate ${label}: ${value}`);
    return;
  }

  seen.add(value);
}

function normalizeTaiwanTimestamp(value: string): string {
  const timestampMatch = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/);
  if (!timestampMatch) {
    return value;
  }

  return `${timestampMatch[1]}T${timestampMatch[2]}+08:00`;
}

function formatCartCode(cartNumber: number): string {
  return `CART-${String(cartNumber).padStart(2, "0")}`;
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}
