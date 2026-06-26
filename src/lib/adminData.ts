import { randomBytes } from "node:crypto";

import { createScannerTokenHash } from "./scannerAuth";

type SupabaseError = {
  message: string;
  details?: string;
  hint?: string;
  code?: string;
};

type SupabaseResult<T> = {
  data: T | null;
  error: SupabaseError | null;
};

type SupabasePromise<T> = PromiseLike<SupabaseResult<T>>;

type ChainableQuery<T> = {
  order: (column: string, options?: { ascending?: boolean; foreignTable?: string }) => ChainableQuery<T>;
  limit: (count: number) => SupabasePromise<T>;
  ilike: (column: string, pattern: string) => ChainableQuery<T>;
  neq: (column: string, value: string) => ChainableQuery<T>;
  eq: (column: string, value: string) => {
    maybeSingle: () => SupabasePromise<Record<string, unknown>>;
  };
};

type InsertQuery<T> = {
  select: (columns: string) => {
    single: () => SupabasePromise<T>;
  };
};

type AdminTable = {
  select: (columns: string) => ChainableQuery<Record<string, unknown>[]>;
  insert: (payload: Record<string, unknown>) => InsertQuery<Record<string, unknown>>;
};

export type AdminDataSupabase = {
  from: (table: "carts" | "ipads" | "cart_status_snapshots" | "scanners") => AdminTable;
};

export type AdminCart = {
  id: string;
  cart_code: string;
  name: string;
  sort_order: number;
  is_required_inventory: boolean;
  ipad_count: number;
  ipads: Array<{
    id: string;
    display_name: string;
    username: string;
    role: string;
    seat_label: string | null;
    serial_number: string;
    udid: string;
  }>;
  scanner: {
    id: string;
    scanner_code: string;
    name: string;
    last_seen_at: string | null;
    firmware_version: string | null;
    is_active: boolean;
  } | null;
};

export type AdminIpad = {
  id: string;
  display_name: string;
  username: string;
  serial_number: string;
  udid: string;
  role: string;
  seat_label: string | null;
  cart: {
    cart_code: string;
    name: string;
  } | null;
};

export type AdminAnomaly = {
  id: string;
  calculated_at: string;
  status: string;
  expected_count: number;
  likely_present_count: number;
  suspected_missing_count: number;
  unexpected_count: number;
  scanner_online: boolean;
  details: unknown;
  cart: {
    cart_code: string;
    name: string;
  } | null;
};

export type CreateScannerInput = {
  scanner_code?: unknown;
  cart_code?: unknown;
  name?: unknown;
};

export class AdminDataError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "AdminDataError";
  }
}

const ipadSearchColumns = ["display_name", "username", "serial_number", "udid"] as const;
const postgrestSearchSyntaxPattern = /[\\%_,().:*?{}\[\]"']/g;

export function getPostgrestSearchPattern(query: string): string {
  const trimmedQuery = query.trim();
  const escapedQuery = trimmedQuery.replace(postgrestSearchSyntaxPattern, (character) => `\\${character}`);
  return `%${escapedQuery}%`;
}

export async function getAdminCarts(supabase: AdminDataSupabase): Promise<{ carts: AdminCart[] }> {
  const result = await supabase
    .from("carts")
    .select(
      [
        "id",
        "cart_code",
        "name",
        "sort_order",
        "is_required_inventory",
        "ipads(id, display_name, username, role, seat_label, serial_number, udid)",
        "scanners(id, scanner_code, name, last_seen_at, firmware_version, is_active)"
      ].join(", ")
    )
    .order("sort_order", { ascending: true })
    .limit(500);
  throwIfSupabaseError("load carts", result.error);

  return {
    carts: (result.data ?? []).map(toAdminCart)
  };
}

export async function getAdminIpads(supabase: AdminDataSupabase, query: string | null): Promise<{ ipads: AdminIpad[] }> {
  const trimmedQuery = query?.trim() ?? "";
  if (trimmedQuery.length === 0) {
    const result = await baseIpadQuery(supabase)
      .order("display_name", { ascending: true })
      .limit(50);
    throwIfSupabaseError("load ipads", result.error);

    return { ipads: (result.data ?? []).map(toAdminIpad) };
  }

  const pattern = getPostgrestSearchPattern(trimmedQuery);
  const ipadsById = new Map<string, AdminIpad>();

  for (const column of ipadSearchColumns) {
    if (ipadsById.size >= 50) {
      break;
    }

    const result = await baseIpadQuery(supabase)
      .ilike(column, pattern)
      .order("display_name", { ascending: true })
      .limit(50);
    throwIfSupabaseError(`search ipads by ${column}`, result.error);

    for (const row of result.data ?? []) {
      const ipad = toAdminIpad(row);
      if (!ipadsById.has(ipad.id)) {
        ipadsById.set(ipad.id, ipad);
      }
      if (ipadsById.size >= 50) {
        break;
      }
    }
  }

  return { ipads: Array.from(ipadsById.values()) };
}

export async function getAdminAnomalies(supabase: AdminDataSupabase): Promise<{ anomalies: AdminAnomaly[] }> {
  const result = await supabase
    .from("cart_status_snapshots")
    .select(
      [
        "id",
        "calculated_at",
        "status",
        "expected_count",
        "likely_present_count",
        "suspected_missing_count",
        "unexpected_count",
        "scanner_online",
        "details",
        "carts(cart_code, name)"
      ].join(", ")
    )
    .neq("status", "normal")
    .order("calculated_at", { ascending: false })
    .limit(100);
  throwIfSupabaseError("load anomalies", result.error);

  return {
    anomalies: (result.data ?? []).map(toAdminAnomaly)
  };
}

export async function createAdminScanner(
  supabase: AdminDataSupabase,
  input: CreateScannerInput,
  scannerTokenPepper: string | undefined
): Promise<{ scanner_code: string; token: string }> {
  const scannerCode = asRequiredString(input.scanner_code);
  const cartCode = asRequiredString(input.cart_code);
  const name = asOptionalString(input.name) ?? scannerCode;

  if (!scannerCode || !cartCode) {
    throw new AdminDataError("scanner_code and cart_code are required", 400);
  }

  const pepper = scannerTokenPepper?.trim() ?? "";
  if (pepper.length === 0) {
    throw new AdminDataError("SCANNER_TOKEN_PEPPER is required", 500);
  }

  const cartResult = await supabase
    .from("carts")
    .select("id, cart_code")
    .eq("cart_code", cartCode)
    .maybeSingle();
  throwIfSupabaseError("load cart", cartResult.error);
  if (!cartResult.data) {
    throw new AdminDataError("Cart not found", 404);
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = await createScannerTokenHash(token, pepper);
  const insertResult = await supabase
    .from("scanners")
    .insert({
      scanner_code: scannerCode,
      cart_id: String(cartResult.data.id),
      name,
      token_hash: tokenHash
    })
    .select("scanner_code")
    .single();

  if (insertResult.error) {
    if (isDuplicateError(insertResult.error)) {
      throw new AdminDataError("Scanner already exists for this scanner code or cart", 409);
    }

    throwIfSupabaseError("insert scanner", insertResult.error);
  }

  return {
    scanner_code: String(insertResult.data?.scanner_code ?? scannerCode),
    token
  };
}

function baseIpadQuery(supabase: AdminDataSupabase): ChainableQuery<Record<string, unknown>[]> {
  return supabase
    .from("ipads")
    .select("id, display_name, username, serial_number, udid, role, seat_label, carts(cart_code, name)");
}

function toAdminCart(row: Record<string, unknown>): AdminCart {
  const ipads = asArray(row.ipads).map((ipad) => ({
    id: asString(ipad.id),
    display_name: asString(ipad.display_name),
    username: asString(ipad.username),
    role: asString(ipad.role),
    seat_label: asNullableString(ipad.seat_label),
    serial_number: asString(ipad.serial_number),
    udid: asString(ipad.udid)
  }));
  const scannerRow = firstOrNull(row.scanners);

  return {
    id: asString(row.id),
    cart_code: asString(row.cart_code),
    name: asString(row.name),
    sort_order: asNumber(row.sort_order),
    is_required_inventory: Boolean(row.is_required_inventory),
    ipad_count: ipads.length,
    ipads,
    scanner: scannerRow
      ? {
          id: asString(scannerRow.id),
          scanner_code: asString(scannerRow.scanner_code),
          name: asString(scannerRow.name),
          last_seen_at: asNullableString(scannerRow.last_seen_at),
          firmware_version: asNullableString(scannerRow.firmware_version),
          is_active: Boolean(scannerRow.is_active)
        }
      : null
  };
}

function toAdminIpad(row: Record<string, unknown>): AdminIpad {
  const cartRow = firstOrNull(row.carts);

  return {
    id: asString(row.id),
    display_name: asString(row.display_name),
    username: asString(row.username),
    serial_number: asString(row.serial_number),
    udid: asString(row.udid),
    role: asString(row.role),
    seat_label: asNullableString(row.seat_label),
    cart: cartRow
      ? {
          cart_code: asString(cartRow.cart_code),
          name: asString(cartRow.name)
        }
      : null
  };
}

function toAdminAnomaly(row: Record<string, unknown>): AdminAnomaly {
  const cartRow = firstOrNull(row.carts);

  return {
    id: asString(row.id),
    calculated_at: asString(row.calculated_at),
    status: asString(row.status),
    expected_count: asNumber(row.expected_count),
    likely_present_count: asNumber(row.likely_present_count),
    suspected_missing_count: asNumber(row.suspected_missing_count),
    unexpected_count: asNumber(row.unexpected_count),
    scanner_online: Boolean(row.scanner_online),
    details: row.details,
    cart: cartRow
      ? {
          cart_code: asString(cartRow.cart_code),
          name: asString(cartRow.name)
        }
      : null
  };
}

function asRequiredString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asOptionalString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function firstOrNull(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    return isRecord(value[0]) ? value[0] : null;
  }

  return isRecord(value) ? value : null;
}

function asArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && Array.isArray(value) === false;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : String(value ?? "");
}

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  return asString(value);
}

function asNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value ?? 0);
}

function throwIfSupabaseError(operation: string, error: SupabaseError | null): void {
  if (!error) {
    return;
  }

  const details = [error.message, error.details, error.hint, error.code].filter(Boolean).join(" ");
  throw new Error(`Supabase ${operation} failed: ${details}`);
}

function isDuplicateError(error: SupabaseError): boolean {
  const details = [error.message, error.details, error.hint, error.code].filter(Boolean).join(" ").toLowerCase();
  return error.code === "23505" || details.includes("duplicate") || details.includes("unique");
}
