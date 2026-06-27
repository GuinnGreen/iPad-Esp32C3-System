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

type RawAssetRow = Record<string, string>;

type UsernameParseResult = Pick<ImportedIpad, "role" | "cartCode" | "seatLabel"> & {
  sortOrder: number | null;
};

const REQUIRED_COLUMN_ALIASES = {
  displayName: ["Display Name", "Device Name", "Name"],
  username: ["Username", "User Name", "Assigned User", "User"],
  wifiMac: ["Wi-Fi MAC Address", "WiFi MAC Address", "Wifi MAC Address", "Wi-Fi MAC"],
  serialNumber: ["Serial Number", "Serial"],
  osVersion: ["OS Version", "iOS Version", "Operating System Version"],
  bleCapability: [
    "Bluetooth Low Energy Capability",
    "BLE Capable",
    "Bluetooth Low Energy Capable"
  ],
  lastInventoryUpdate: ["Last Inventory Update", "Last Check-in", "Last Inventory"],
  udid: ["UDID", "Device UDID"],
  bluetoothMac: ["Bluetooth MAC Address", "Bluetooth MAC", "Bluetooth Address"]
} as const;

type RequiredColumnKey = keyof typeof REQUIRED_COLUMN_ALIASES;

const REQUIRED_COLUMN_LABELS: Record<RequiredColumnKey, string> = {
  displayName: "Display Name",
  username: "Username",
  wifiMac: "Wi-Fi MAC Address",
  serialNumber: "Serial Number",
  osVersion: "OS Version",
  bleCapability: "Bluetooth Low Energy Capability",
  lastInventoryUpdate: "Last Inventory Update",
  udid: "UDID",
  bluetoothMac: "Bluetooth MAC Address"
};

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

  const columnMap = resolveRequiredColumns(fields);

  for (const key of Object.keys(REQUIRED_COLUMN_ALIASES) as RequiredColumnKey[]) {
    if (!columnMap[key]) {
      errors.push(`Missing required column: ${REQUIRED_COLUMN_LABELS[key]}`);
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
    const displayName = cleanRequired(row, columnMap, "displayName");
    const username = cleanRequired(row, columnMap, "username");
    const serialNumber = cleanRequired(row, columnMap, "serialNumber");
    const udid = cleanRequired(row, columnMap, "udid");

    addDuplicateError(errors, seenDisplayNames, displayName, "Display Name");
    addDuplicateError(errors, seenUsernames, username, "Username");
    addDuplicateError(errors, seenSerials, serialNumber, "Serial Number");
    addDuplicateError(errors, seenUdids, udid, "UDID");

    const usernameInfo = parseUsername(username, displayName, errors);
    const sourceLastInventoryUpdate = normalizeLastInventoryUpdate(
      cleanRequired(row, columnMap, "lastInventoryUpdate"),
      displayName,
      errors
    );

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
      wifiMac: cleanRequired(row, columnMap, "wifiMac"),
      bluetoothMac: cleanRequired(row, columnMap, "bluetoothMac"),
      osVersion: cleanRequired(row, columnMap, "osVersion"),
      bleCapability: cleanRequired(row, columnMap, "bleCapability"),
      sourceLastInventoryUpdate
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

function resolveRequiredColumns(fields: string[]): Partial<Record<RequiredColumnKey, string>> {
  const normalizedFieldByName = new Map(fields.map((field) => [normalizeHeader(field), field]));
  const columnMap: Partial<Record<RequiredColumnKey, string>> = {};

  for (const key of Object.keys(REQUIRED_COLUMN_ALIASES) as RequiredColumnKey[]) {
    for (const alias of REQUIRED_COLUMN_ALIASES[key]) {
      const field = normalizedFieldByName.get(normalizeHeader(alias));
      if (field) {
        columnMap[key] = field;
        break;
      }
    }
  }

  return columnMap;
}

function cleanRequired(
  row: RawAssetRow,
  columnMap: Partial<Record<RequiredColumnKey, string>>,
  key: RequiredColumnKey
): string {
  const field = columnMap[key];
  return field ? clean(row[field]) : "";
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseUsername(
  username: string,
  displayName: string,
  errors: string[]
): UsernameParseResult {
  const studentMatch = username.match(/^(\d{2})_學生(\d{2})$/);
  if (studentMatch) {
    const cartNumberText = studentMatch[1];
    const cartNumber = Number(cartNumberText);
    if (!isValidRequiredCartNumber(cartNumber)) {
      errors.push(`Invalid cart number for ${displayName}: ${cartNumberText}`);
      return toSpecialUsername(username);
    }

    return {
      role: "student",
      cartCode: formatCartCode(cartNumber),
      seatLabel: studentMatch[2],
      sortOrder: cartNumber
    };
  }

  const teacherMatch = username.match(/^教師_(\d{2})$/);
  if (teacherMatch) {
    const cartNumberText = teacherMatch[1];
    const cartNumber = Number(cartNumberText);
    if (!isValidRequiredCartNumber(cartNumber)) {
      errors.push(`Invalid cart number for ${displayName}: ${cartNumberText}`);
      return toSpecialUsername(username);
    }

    return {
      role: "teacher",
      cartCode: formatCartCode(cartNumber),
      seatLabel: "教師",
      sortOrder: cartNumber
    };
  }

  return toSpecialUsername(username);
}

function toSpecialUsername(username: string): UsernameParseResult {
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

function normalizeLastInventoryUpdate(value: string, displayName: string, errors: string[]): string {
  const timestampMatch = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/);
  if (timestampMatch) {
    const normalizedTimestamp = `${timestampMatch[1]}T${timestampMatch[2]}+08:00`;
    if (isValidDateTimeParts(timestampMatch[1], timestampMatch[2])) {
      return normalizedTimestamp;
    }

    errors.push(`Invalid Last Inventory Update for ${displayName}: ${value}`);
    return "";
  }

  if (isValidIsoOffsetTimestamp(value)) {
    return value;
  }

  errors.push(`Invalid Last Inventory Update for ${displayName}: ${value}`);
  return "";
}

function isValidIsoOffsetTimestamp(value: string): boolean {
  const isoMatch = value.match(
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
  );
  if (!isoMatch) {
    return false;
  }

  return isValidDateTimeParts(isoMatch[1], isoMatch[2]) && !Number.isNaN(Date.parse(value));
}

function isValidDateTimeParts(datePart: string, timePart: string): boolean {
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute, second] = timePart.split(":").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

function isValidRequiredCartNumber(cartNumber: number): boolean {
  return cartNumber >= 1 && cartNumber <= REQUIRED_CART_COUNT;
}

function formatCartCode(cartNumber: number): string {
  return `CART-${String(cartNumber).padStart(2, "0")}`;
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}
