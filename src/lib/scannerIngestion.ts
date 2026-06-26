import { verifyScannerToken } from "./scannerAuth";
import type { HeartbeatPayload, ObservationPayload } from "./scannerPayload";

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

type ScannerRecord = {
  id: string;
  token_hash: string;
  is_active: boolean;
};

type IpadRecord = {
  id: string;
  display_name: string;
};

type ScannerSelectBuilder = {
  eq: (column: "scanner_code", value: string) => {
    maybeSingle: () => PromiseLike<SupabaseResult<ScannerRecord>>;
  };
};

type ScannerUpdateBuilder = {
  eq: (column: "id", value: string) => PromiseLike<SupabaseResult<null>>;
};

type IpadSelectBuilder = {
  in: (column: "display_name", values: string[]) => PromiseLike<SupabaseResult<IpadRecord[]>>;
};

type ScannerTable = {
  select: (columns: "id, token_hash, is_active") => ScannerSelectBuilder;
  update: (payload: Record<string, string>) => ScannerUpdateBuilder;
};

type IpadTable = {
  select: (columns: "id, display_name") => IpadSelectBuilder;
};

type BleObservationsTable = {
  insert: (payload: BleObservationRow[]) => PromiseLike<SupabaseResult<null>>;
};

export type ScannerIngestionSupabase = {
  from: {
    (table: "scanners"): ScannerTable;
    (table: "ipads"): IpadTable;
    (table: "ble_observations"): BleObservationsTable;
  };
};

type BleObservationRow = {
  scanner_id: string;
  observed_at: string;
  ble_name: string | null;
  ble_address: string | null;
  rssi: number;
  raw_payload: {
    normalized: true;
    ble_name: string | null;
    ble_address: string | null;
    rssi: number;
  };
  matched_ipad_id: string | null;
  match_method: "display_name" | "unknown";
  confidence: 0.9 | 0;
};

export class ScannerIngestionError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ScannerIngestionError";
  }
}

export async function handleScannerHeartbeat(
  supabase: ScannerIngestionSupabase,
  authorizationHeader: string | null,
  scannerTokenPepper: string | undefined,
  payload: HeartbeatPayload
): Promise<{ ok: true }> {
  const scanner = await loadAuthorizedScanner(supabase, authorizationHeader, scannerTokenPepper, payload.scannerId);

  const updateResult = await supabase
    .from("scanners")
    .update({
      firmware_version: payload.firmwareVersion,
      last_seen_at: payload.timestamp
    })
    .eq("id", scanner.id);
  throwIfSupabaseError("update scanner", updateResult.error);

  return { ok: true };
}

export async function handleScannerObservations(
  supabase: ScannerIngestionSupabase,
  authorizationHeader: string | null,
  scannerTokenPepper: string | undefined,
  payload: ObservationPayload
): Promise<{ ok: true; inserted: number }> {
  const scanner = await loadAuthorizedScanner(supabase, authorizationHeader, scannerTokenPepper, payload.scannerId);

  const updateResult = await supabase
    .from("scanners")
    .update({ last_seen_at: payload.timestamp })
    .eq("id", scanner.id);
  throwIfSupabaseError("update scanner", updateResult.error);

  const ipadByDisplayName = await loadIpadsByDisplayName(supabase, payload.observations.map((observation) => observation.bleName));
  const rows = payload.observations.map((observation): BleObservationRow => {
    const matchedIpad = observation.bleName === null ? undefined : ipadByDisplayName.get(observation.bleName);

    return {
      scanner_id: scanner.id,
      observed_at: payload.timestamp,
      ble_name: observation.bleName,
      ble_address: observation.bleAddress,
      rssi: observation.rssi,
      raw_payload: {
        normalized: true,
        ble_name: observation.bleName,
        ble_address: observation.bleAddress,
        rssi: observation.rssi
      },
      matched_ipad_id: matchedIpad?.id ?? null,
      match_method: matchedIpad ? "display_name" : "unknown",
      confidence: matchedIpad ? 0.9 : 0
    };
  });

  if (rows.length > 0) {
    const insertResult = await supabase.from("ble_observations").insert(rows);
    throwIfSupabaseError("insert ble_observations", insertResult.error);
  }

  return { ok: true, inserted: rows.length };
}

async function loadAuthorizedScanner(
  supabase: ScannerIngestionSupabase,
  authorizationHeader: string | null,
  scannerTokenPepper: string | undefined,
  scannerCode: string
): Promise<ScannerRecord> {
  const pepper = scannerTokenPepper?.trim() ?? "";
  if (pepper.length === 0) {
    throw new ScannerIngestionError("SCANNER_TOKEN_PEPPER is required", 500);
  }

  const scannerResult = await supabase
    .from("scanners")
    .select("id, token_hash, is_active")
    .eq("scanner_code", scannerCode)
    .maybeSingle();
  throwIfSupabaseError("load scanner", scannerResult.error);

  if (!scannerResult.data || !scannerResult.data.is_active) {
    throw new ScannerIngestionError("Scanner not registered", 404);
  }

  const isValidToken = await verifyScannerToken(authorizationHeader ?? "", scannerResult.data.token_hash, pepper);
  if (!isValidToken) {
    throw new ScannerIngestionError("Invalid scanner token", 401);
  }

  return scannerResult.data;
}

async function loadIpadsByDisplayName(
  supabase: ScannerIngestionSupabase,
  bleNames: Array<string | null>
): Promise<Map<string, IpadRecord>> {
  const uniqueNames = Array.from(new Set(bleNames.filter((bleName): bleName is string => bleName !== null)));
  if (uniqueNames.length === 0) {
    return new Map();
  }

  const ipadResult = await supabase.from("ipads").select("id, display_name").in("display_name", uniqueNames);
  throwIfSupabaseError("load ipads", ipadResult.error);

  return new Map((ipadResult.data ?? []).map((ipad) => [ipad.display_name, ipad]));
}

function throwIfSupabaseError(operation: string, error: SupabaseError | null): void {
  if (!error) {
    return;
  }

  const details = [error.message, error.details, error.hint, error.code].filter(Boolean).join(" ");
  throw new Error(`Supabase ${operation} failed: ${details}`);
}
