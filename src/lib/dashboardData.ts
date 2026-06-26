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

type CartRow = Record<string, unknown>;
type SnapshotRow = Record<string, unknown>;
type ObservationRow = Record<string, unknown>;

type ChainableListQuery<T> = {
  order: (column: string, options?: { ascending?: boolean }) => {
    limit: (count: number) => SupabasePromise<T>;
  };
  eq?: (column: string, value: string) => {
    maybeSingle: () => SupabasePromise<Record<string, unknown>>;
  };
};

type CartSelectQuery = {
  order: (column: string, options?: { ascending?: boolean }) => {
    limit: (count: number) => SupabasePromise<CartRow[]>;
  };
  eq: (column: string, value: string) => {
    maybeSingle: () => SupabasePromise<CartRow>;
  };
};

type ObservationSelectQuery = {
  eq: (column: "scanner_id", value: string) => {
    order: (column: string, options?: { ascending?: boolean }) => {
      limit: (count: number) => SupabasePromise<ObservationRow[]>;
    };
  };
};

export type DashboardDataSupabase = {
  from: {
    (table: "carts"): {
      select: (columns: string) => CartSelectQuery;
    };
    (table: "ipads"): {
      select: (columns: string) => {
        limit: (count: number) => SupabasePromise<Record<string, unknown>[]>;
      };
    };
    (table: "cart_status_snapshots"): {
      select: (columns: string) => ChainableListQuery<SnapshotRow[]>;
    };
    (table: "ble_observations"): {
      select: (columns: string) => ObservationSelectQuery;
    };
  };
};

export type DashboardMetrics = {
  cartCount: number;
  ipadCount: number;
  scannerOnlineCount: number;
  scannerOfflineCount: number;
  suspectedMissingCount: number;
  lastCalculatedAt: string | null;
};

export type DashboardCartRow = {
  id: string;
  cart_code: string;
  name: string;
  sort_order: number;
  ipad_count: number;
  scanner: DashboardScanner | null;
  expected_count: number;
  likely_present_count: number;
  suspected_missing_count: number;
  unexpected_count: number;
  scanner_online: boolean;
  status: "normal" | "warning" | "offline" | "unknown";
  calculated_at: string | null;
};

export type DashboardScanner = {
  id: string;
  scanner_code: string;
  name: string;
  last_seen_at: string | null;
  firmware_version: string | null;
  is_active: boolean;
};

export type DashboardSummary = {
  metrics: DashboardMetrics;
  carts: DashboardCartRow[];
};

export type DashboardCartDetail = {
  cart: {
    id: string;
    cart_code: string;
    name: string;
  };
  scanner: DashboardScanner | null;
  expectedIpads: Array<{
    id: string;
    display_name: string;
    username: string;
    role: string;
  }>;
  recentObservations: Array<{
    id: string;
    received_at: string;
    observed_at: string;
    ble_name: string | null;
    ble_address: string | null;
    rssi: number;
    match_method: string;
    confidence: number;
    matched_ipad_id: string | null;
    matched_ipad: {
      display_name: string;
      username: string;
    } | null;
  }>;
  ipadStatuses: Array<{
    id: string;
    display_name: string;
    username: string;
    role: string;
    status: "suspected_present" | "suspected_missing";
    last_seen_at: string | null;
    rssi: number | null;
    confidence: number | null;
    match_method: string | null;
    evidence_ble_name: string | null;
  }>;
};

type DashboardSummaryOptions = {
  now?: Date;
  scannerOnlineThresholdMs?: number;
};

type DashboardCartDetailOptions = {
  now?: Date;
};

const maxCarts = 500;
const maxIpads = 2000;
const maxSnapshots = 2000;
const maxObservations = 20;
const defaultScannerOnlineThresholdMs = 2 * 60 * 1000;
const defaultPresentWindowMs = 5 * 60 * 1000;
const minimumPresentConfidence = 0.5;

export async function getDashboardSummary(
  supabase: DashboardDataSupabase,
  options: DashboardSummaryOptions = {}
): Promise<DashboardSummary> {
  const now = options.now ?? new Date();
  const scannerOnlineThresholdMs = options.scannerOnlineThresholdMs ?? defaultScannerOnlineThresholdMs;

  const cartsResult = await supabase
    .from("carts")
    .select(
      [
        "id",
        "cart_code",
        "name",
        "sort_order",
        "is_required_inventory",
        "ipads(id, display_name, username, role)",
        "scanners(id, scanner_code, name, last_seen_at, firmware_version, is_active)"
      ].join(", ")
    )
    .order("sort_order", { ascending: true })
    .limit(maxCarts);
  throwIfSupabaseError("load dashboard carts", cartsResult.error);

  const ipadsResult = await supabase.from("ipads").select("id").limit(maxIpads);
  throwIfSupabaseError("load dashboard ipad count", ipadsResult.error);

  const snapshotsResult = await supabase
    .from("cart_status_snapshots")
    .select(
      [
        "id",
        "cart_id",
        "calculated_at",
        "expected_count",
        "likely_present_count",
        "suspected_missing_count",
        "unexpected_count",
        "scanner_online",
        "status",
        "details"
      ].join(", ")
    )
    .order("calculated_at", { ascending: false })
    .limit(maxSnapshots);
  throwIfSupabaseError("load dashboard snapshots", snapshotsResult.error);

  const latestSnapshotByCartId = latestSnapshotsByCartId(snapshotsResult.data ?? []);
  const carts = (cartsResult.data ?? []).map((cart) =>
    toDashboardCart(cart, latestSnapshotByCartId.get(String(cart.id)), now, scannerOnlineThresholdMs)
  );

  return {
    metrics: {
      cartCount: carts.length,
      ipadCount: (ipadsResult.data ?? []).length,
      scannerOnlineCount: carts.filter((cart) => cart.scanner_online).length,
      scannerOfflineCount: carts.filter((cart) => !cart.scanner_online).length,
      suspectedMissingCount: carts.reduce((sum, cart) => sum + cart.suspected_missing_count, 0),
      lastCalculatedAt: mostRecentSnapshotTime(snapshotsResult.data ?? [])
    },
    carts
  };
}

export async function getDashboardCartDetail(
  supabase: DashboardDataSupabase,
  cartCode: string,
  options: DashboardCartDetailOptions = {}
): Promise<DashboardCartDetail> {
  const cartResult = await supabase
    .from("carts")
    .select(
      [
        "id",
        "cart_code",
        "name",
        "ipads(id, display_name, username, role)",
        "scanners(id, scanner_code, name, last_seen_at, firmware_version, is_active)"
      ].join(", ")
    )
    .eq("cart_code", cartCode)
    .maybeSingle();
  throwIfSupabaseError("load dashboard cart detail", cartResult.error);

  if (!cartResult.data) {
    throw new Error("Cart not found");
  }

  const scanner = firstOrNull(cartResult.data.scanners);
  const recentObservations = scanner ? await loadRecentObservations(supabase, scanner.id) : [];
  const expectedIpads = asArray(cartResult.data.ipads).map((ipad) => ({
    id: String(ipad.id),
    display_name: String(ipad.display_name),
    username: String(ipad.username),
    role: String(ipad.role)
  }));

  return {
    cart: {
      id: String(cartResult.data.id),
      cart_code: String(cartResult.data.cart_code),
      name: String(cartResult.data.name)
    },
    scanner,
    expectedIpads,
    recentObservations,
    ipadStatuses: buildIpadStatuses(expectedIpads, recentObservations, options.now ?? new Date())
  };
}

async function loadRecentObservations(
  supabase: DashboardDataSupabase,
  scannerId: string
): Promise<DashboardCartDetail["recentObservations"]> {
  const result = await supabase
    .from("ble_observations")
    .select(
      [
        "id",
        "received_at",
        "observed_at",
        "ble_name",
        "ble_address",
        "rssi",
        "match_method",
        "confidence",
        "matched_ipad_id",
        "ipads(display_name, username)"
      ].join(", ")
    )
    .eq("scanner_id", scannerId)
    .order("received_at", { ascending: false })
    .limit(maxObservations);
  throwIfSupabaseError("load recent BLE observations", result.error);

  return (result.data ?? []).map((observation) => {
    const ipad = firstRecordOrNull(observation.ipads);
    return {
      id: String(observation.id),
      received_at: String(observation.received_at),
      observed_at: String(observation.observed_at),
      ble_name: nullableString(observation.ble_name),
      ble_address: nullableString(observation.ble_address),
      rssi: Number(observation.rssi),
      match_method: String(observation.match_method),
      confidence: Number(observation.confidence),
      matched_ipad_id: nullableString(observation.matched_ipad_id),
      matched_ipad: ipad
        ? {
            display_name: String(ipad.display_name),
            username: String(ipad.username)
          }
        : null
    };
  });
}

function buildIpadStatuses(
  expectedIpads: DashboardCartDetail["expectedIpads"],
  recentObservations: DashboardCartDetail["recentObservations"],
  now: Date
): DashboardCartDetail["ipadStatuses"] {
  const nowTime = now.getTime();
  const latestEvidenceByIpadId = new Map<string, DashboardCartDetail["recentObservations"][number]>();

  for (const observation of recentObservations) {
    if (
      observation.matched_ipad_id === null ||
      observation.confidence < minimumPresentConfidence ||
      observation.match_method === "unknown"
    ) {
      continue;
    }

    const observedAt = new Date(observation.observed_at);
    const ageMs = nowTime - observedAt.getTime();
    if (Number.isNaN(observedAt.getTime()) || ageMs < 0 || ageMs > defaultPresentWindowMs) {
      continue;
    }

    const existing = latestEvidenceByIpadId.get(observation.matched_ipad_id);
    if (!existing || new Date(existing.observed_at).getTime() < observedAt.getTime()) {
      latestEvidenceByIpadId.set(observation.matched_ipad_id, observation);
    }
  }

  return expectedIpads
    .map((ipad) => {
      const evidence = latestEvidenceByIpadId.get(ipad.id) ?? null;
      return {
        ...ipad,
        status: evidence ? ("suspected_present" as const) : ("suspected_missing" as const),
        last_seen_at: evidence?.observed_at ?? null,
        rssi: evidence?.rssi ?? null,
        confidence: evidence?.confidence ?? null,
        match_method: evidence?.match_method ?? null,
        evidence_ble_name: evidence?.ble_name ?? null
      };
    })
    .sort((left, right) => {
      if (left.status !== right.status) {
        return left.status === "suspected_missing" ? -1 : 1;
      }
      return left.display_name.localeCompare(right.display_name, "zh-Hant");
    });
}

function latestSnapshotsByCartId(snapshots: SnapshotRow[]): Map<string, SnapshotRow> {
  const latest = new Map<string, SnapshotRow>();
  for (const snapshot of snapshots) {
    const cartId = String(snapshot.cart_id);
    if (!latest.has(cartId)) {
      latest.set(cartId, snapshot);
    }
  }
  return latest;
}

function mostRecentSnapshotTime(snapshots: SnapshotRow[]): string | null {
  return snapshots.length > 0 ? String(snapshots[0].calculated_at) : null;
}

function toDashboardCart(
  cart: CartRow,
  snapshot: SnapshotRow | undefined,
  now: Date,
  scannerOnlineThresholdMs: number
): DashboardCartRow {
  const ipads = asArray(cart.ipads);
  const scanner = firstOrNull(cart.scanners);
  const scannerOnline = scanner !== null && isScannerRecentlySeen(scanner.last_seen_at, now, scannerOnlineThresholdMs);
  const snapshotStatus = snapshot ? asDashboardStatus(snapshot.status) : "unknown";
  const status = scannerOnline === false ? "offline" : snapshotStatus === "offline" ? "warning" : snapshotStatus;

  return {
    id: String(cart.id),
    cart_code: String(cart.cart_code),
    name: String(cart.name),
    sort_order: Number(cart.sort_order),
    ipad_count: ipads.length,
    scanner,
    expected_count: snapshot ? Number(snapshot.expected_count) : ipads.length,
    likely_present_count: snapshot ? Number(snapshot.likely_present_count) : 0,
    suspected_missing_count: snapshot ? Number(snapshot.suspected_missing_count) : ipads.length,
    unexpected_count: snapshot ? Number(snapshot.unexpected_count) : 0,
    scanner_online: scannerOnline,
    status,
    calculated_at: snapshot ? String(snapshot.calculated_at) : null
  };
}

function isScannerRecentlySeen(value: string | null, now: Date, thresholdMs: number): boolean {
  if (!value) {
    return false;
  }

  const ageMs = now.getTime() - new Date(value).getTime();
  return ageMs >= 0 && ageMs <= thresholdMs;
}

function asDashboardStatus(value: unknown): DashboardCartRow["status"] {
  if (value === "normal" || value === "warning" || value === "offline") {
    return value;
  }
  return "unknown";
}

function firstOrNull(value: unknown): DashboardScanner | null {
  const first = firstRecordOrNull(value);
  if (!first) {
    return null;
  }

  return {
    id: String(first.id),
    scanner_code: String(first.scanner_code),
    name: String(first.name),
    last_seen_at: nullableString(first.last_seen_at),
    firmware_version: nullableString(first.firmware_version),
    is_active: Boolean(first.is_active)
  };
}

function firstRecordOrNull(value: unknown): Record<string, unknown> | null {
  return asArray(value)[0] ?? null;
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is Record<string, unknown> => item !== null && typeof item === "object");
  }
  if (value !== null && typeof value === "object") {
    return [value as Record<string, unknown>];
  }
  return [];
}

function nullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
}

function throwIfSupabaseError(operation: string, error: SupabaseError | null): void {
  if (!error) {
    return;
  }

  const details = [error.message, error.details, error.hint, error.code].filter(Boolean).join(" ");
  throw new Error(`Supabase ${operation} failed: ${details}`);
}
