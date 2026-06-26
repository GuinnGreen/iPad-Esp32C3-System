import { calculateCartStatus, type RecentObservation } from "./cartStatus";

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

type CartRow = {
  id: string;
  cart_code: string;
  ipads?: unknown;
  scanners?: unknown;
};

type IpadRow = {
  id: string;
  display_name: string;
  role: "student" | "teacher" | "special";
};

type ScannerRow = {
  id: string;
  last_seen_at: string | null;
  is_active: boolean;
};

type ObservationRow = {
  matched_ipad_id: string | null;
  ble_name: string | null;
  rssi: number;
  observed_at: string;
  confidence: number;
};

type SnapshotRow = {
  cart_id: string;
  calculated_at: string;
  expected_count: number;
  likely_present_count: number;
  suspected_missing_count: number;
  unexpected_count: number;
  scanner_online: boolean;
  status: "normal" | "warning" | "offline";
  details: {
    suspectedMissing: string[];
    likelyPresent: string[];
    unexpectedBleNames: string[];
    misplacedIpads: string[];
  };
};

type CartQuery = {
  order: (column: string, options?: { ascending?: boolean }) => {
    limit: (count: number) => SupabasePromise<CartRow[]>;
  };
};

type ObservationQuery = {
  eq: (column: "scanner_id", value: string) => {
    gte: (column: "observed_at", value: string) => {
      order: (column: "observed_at", options?: { ascending?: boolean }) => {
        limit: (count: number) => SupabasePromise<ObservationRow[]>;
      };
    };
  };
};

type CartStatusSnapshotTable = {
  insert: (payload: SnapshotRow[]) => SupabasePromise<null>;
};

export type StatusRecalculationSupabase = {
  from: {
    (table: "carts"): {
      select: (columns: string) => CartQuery;
    };
    (table: "ble_observations"): {
      select: (columns: string) => ObservationQuery;
    };
    (table: "cart_status_snapshots"): CartStatusSnapshotTable;
  };
};

type RecalculateCartStatusesOptions = {
  now?: Date;
  presentWindowMs?: number;
  scannerOnlineThresholdMs?: number;
};

type RecalculateCartStatusesResult = {
  calculatedAt: string;
  cartCount: number;
  snapshotCount: number;
};

const defaultPresentWindowMs = 5 * 60 * 1000;
const maxCarts = 500;
const maxRecentObservationsPerScanner = 2000;

export async function recalculateCartStatuses(
  supabase: StatusRecalculationSupabase,
  options: RecalculateCartStatusesOptions = {}
): Promise<RecalculateCartStatusesResult> {
  const now = options.now ?? new Date();
  const calculatedAt = now.toISOString();
  const presentWindowMs = options.presentWindowMs ?? defaultPresentWindowMs;
  const recentSince = new Date(now.getTime() - presentWindowMs).toISOString();

  const cartsResult = await supabase
    .from("carts")
    .select(
      [
        "id",
        "cart_code",
        "ipads(id, display_name, role)",
        "scanners(id, last_seen_at, is_active)"
      ].join(", ")
    )
    .order("sort_order", { ascending: true })
    .limit(maxCarts);
  throwIfSupabaseError("load carts for status recalculation", cartsResult.error);

  const carts = cartsResult.data ?? [];
  const snapshots: SnapshotRow[] = [];

  for (const cart of carts) {
    const expectedIpads = asArray(cart.ipads).map(toIpadRow);
    const scanner = firstOrNull(cart.scanners);
    const observations = scanner ? await loadRecentObservations(supabase, scanner.id, recentSince) : [];
    const result = calculateCartStatus({
      now,
      cartCode: String(cart.cart_code),
      expectedIpads: expectedIpads.map((ipad) => ({
        id: ipad.id,
        displayName: ipad.display_name,
        role: ipad.role
      })),
      scannerLastSeenAt: scanner?.last_seen_at ? new Date(scanner.last_seen_at) : null,
      observations,
      presentWindowMs,
      scannerOnlineThresholdMs: options.scannerOnlineThresholdMs
    });

    snapshots.push({
      cart_id: String(cart.id),
      calculated_at: calculatedAt,
      expected_count: result.expectedCount,
      likely_present_count: result.likelyPresentCount,
      suspected_missing_count: result.suspectedMissingCount,
      unexpected_count: result.unexpectedCount,
      scanner_online: result.scannerOnline,
      status: result.status,
      details: result.details
    });
  }

  if (snapshots.length > 0) {
    const insertResult = await supabase.from("cart_status_snapshots").insert(snapshots);
    throwIfSupabaseError("insert cart status snapshots", insertResult.error);
  }

  return {
    calculatedAt,
    cartCount: carts.length,
    snapshotCount: snapshots.length
  };
}

async function loadRecentObservations(
  supabase: StatusRecalculationSupabase,
  scannerId: string,
  recentSince: string
): Promise<RecentObservation[]> {
  const observationsResult = await supabase
    .from("ble_observations")
    .select("matched_ipad_id, ble_name, rssi, observed_at, confidence")
    .eq("scanner_id", scannerId)
    .gte("observed_at", recentSince)
    .order("observed_at", { ascending: false })
    .limit(maxRecentObservationsPerScanner);
  throwIfSupabaseError("load recent BLE observations", observationsResult.error);

  return (observationsResult.data ?? []).map((observation) => ({
    matchedIpadId: observation.matched_ipad_id,
    bleName: observation.ble_name,
    rssi: Number(observation.rssi),
    observedAt: new Date(observation.observed_at),
    confidence: Number(observation.confidence)
  }));
}

function toIpadRow(value: Record<string, unknown>): IpadRow {
  return {
    id: String(value.id),
    display_name: String(value.display_name),
    role: asIpadRole(value.role)
  };
}

function asIpadRole(value: unknown): "student" | "teacher" | "special" {
  if (value === "teacher" || value === "special") {
    return value;
  }

  return "student";
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => item !== null && typeof item === "object") : [];
}

function firstOrNull(value: unknown): ScannerRow | null {
  const first =
    Array.isArray(value) ? asArray(value)[0] : value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;
  if (!first) {
    return null;
  }

  return {
    id: String(first.id),
    last_seen_at: first.last_seen_at === null || first.last_seen_at === undefined ? null : String(first.last_seen_at),
    is_active: Boolean(first.is_active)
  };
}

function throwIfSupabaseError(operation: string, error: SupabaseError | null): void {
  if (!error) {
    return;
  }

  const details = [error.message, error.details, error.hint, error.code].filter(Boolean).join(" ");
  throw new Error(`Supabase ${operation} failed: ${details}`);
}
