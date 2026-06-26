import type { ImportPreview } from "./assetImport";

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

type SupabaseQuery<T> = PromiseLike<SupabaseResult<T>>;

type SupabaseTable = {
  upsert: (
    payload: Record<string, unknown>[],
    options: { onConflict: string }
  ) => {
    select: (columns: string) => SupabaseQuery<Record<string, unknown>[]>;
  };
  select: (columns: string) => {
    in: (column: string, values: string[]) => SupabaseQuery<Record<string, unknown>[]>;
  };
};

export type ImportPersistenceSupabase = {
  from: (table: "carts" | "ipads") => SupabaseTable;
};

type PersistImportResult = {
  cartCount: number;
  ipadCount: number;
};

type PersistedCart = {
  id: string;
  cart_code: string;
};

export async function persistImportPreview(
  supabase: ImportPersistenceSupabase,
  preview: ImportPreview
): Promise<PersistImportResult> {
  if (preview.errors.length > 0) {
    throw new Error("Cannot apply import with validation errors");
  }

  const cartRows = preview.carts.map((cart) => ({
    cart_code: cart.cartCode,
    name: cart.name,
    sort_order: cart.sortOrder,
    is_required_inventory: cart.isRequiredInventory
  }));

  if (cartRows.length > 0) {
    const cartUpsertResult = await supabase
      .from("carts")
      .upsert(cartRows, { onConflict: "cart_code" })
      .select("id, cart_code");
    throwIfSupabaseError("upsert carts", cartUpsertResult.error);
  }

  const cartCodes = preview.carts.map((cart) => cart.cartCode);
  const persistedCarts = await reloadCarts(supabase, cartCodes);
  const cartIdByCode = new Map(persistedCarts.map((cart) => [cart.cart_code, cart.id]));

  const ipadRows = preview.ipads.map((ipad) => {
    const cartId = ipad.cartCode === null ? null : cartIdByCode.get(ipad.cartCode);
    if (ipad.cartCode !== null && cartId === undefined) {
      throw new Error(`Missing persisted cart for ${ipad.cartCode}`);
    }

    return {
      display_name: ipad.displayName,
      username: ipad.username,
      role: ipad.role,
      cart_id: cartId ?? null,
      seat_label: ipad.seatLabel,
      serial_number: ipad.serialNumber,
      udid: ipad.udid,
      wifi_mac: ipad.wifiMac,
      bluetooth_mac: ipad.bluetoothMac,
      os_version: ipad.osVersion,
      ble_capability: ipad.bleCapability,
      source_last_inventory_update: ipad.sourceLastInventoryUpdate
    };
  });

  if (ipadRows.length > 0) {
    const ipadUpsertResult = await supabase
      .from("ipads")
      .upsert(ipadRows, { onConflict: "serial_number" })
      .select("id");
    throwIfSupabaseError("upsert ipads", ipadUpsertResult.error);
  }

  return {
    cartCount: preview.carts.length,
    ipadCount: preview.ipads.length
  };
}

async function reloadCarts(
  supabase: ImportPersistenceSupabase,
  cartCodes: string[]
): Promise<PersistedCart[]> {
  if (cartCodes.length === 0) {
    return [];
  }

  const cartReloadResult = await supabase
    .from("carts")
    .select("id, cart_code")
    .in("cart_code", cartCodes);
  throwIfSupabaseError("reload carts", cartReloadResult.error);

  return (cartReloadResult.data ?? []).map((row) => ({
    id: String(row.id),
    cart_code: String(row.cart_code)
  }));
}

function throwIfSupabaseError(operation: string, error: SupabaseError | null): void {
  if (!error) {
    return;
  }

  const details = [error.message, error.details, error.hint, error.code].filter(Boolean).join(" ");
  throw new Error(`Supabase ${operation} failed: ${details}`);
}
