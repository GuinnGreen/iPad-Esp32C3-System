import { describe, expect, it } from "vitest";

import {
  createAdminScanner,
  getAdminIpads,
  getPostgrestSearchPattern,
  AdminDataError,
  type AdminDataSupabase
} from "../lib/adminData";
import { createScannerTokenHash } from "../lib/scannerAuth";

type SupabaseError = { message: string; details?: string; hint?: string; code?: string };
type QueryResult<T> = Promise<{ data: T; error: null } | { data: null; error: SupabaseError }>;

class FakeSupabase {
  readonly calls: Array<{
    table: string;
    action: string;
    column?: string;
    payload?: unknown;
    options?: unknown;
  }> = [];
  carts = [{ id: "cart-1", cart_code: "01", name: "第 1 車", sort_order: 1 }];
  ipads = [
    {
      id: "ipad-1",
      display_name: "YZES_IPAD9_001",
      username: "01_學生01",
      serial_number: "SERIAL001",
      udid: "udid-001",
      role: "student",
      seat_label: "01",
      cart_id: "cart-1",
      carts: { cart_code: "01", name: "第 1 車" }
    },
    {
      id: "ipad-2",
      display_name: "YZES_IPAD9_002",
      username: "01_學生02",
      serial_number: "SERIAL002",
      udid: "udid-002",
      role: "student",
      seat_label: "02",
      cart_id: "cart-1",
      carts: { cart_code: "01", name: "第 1 車" }
    }
  ];
  cartSelectError: SupabaseError | null = null;
  scannerInsertError: SupabaseError | null = null;

  from(table: string) {
    if (table === "carts") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          return {
            eq: (column: string, value: string) => {
              this.calls.push({ table, action: "eq", column, payload: value });
              return {
                maybeSingle: (): QueryResult<(typeof this.carts)[number]> =>
                  Promise.resolve({
                    data: this.carts.find((cart) => cart.cart_code === value) ?? null,
                    error: this.cartSelectError
                  } as Awaited<QueryResult<(typeof this.carts)[number]>>)
              };
            }
          };
        }
      };
    }

    if (table === "ipads") {
      return {
        select: (columns: string) => {
          this.calls.push({ table, action: "select", payload: columns });
          const builder = {
            order: (column: string) => {
              this.calls.push({ table, action: "order", column });
              return {
                limit: (limit: number): QueryResult<typeof this.ipads> => {
                  this.calls.push({ table, action: "limit", payload: limit });
                  return Promise.resolve({ data: this.ipads.slice(0, limit), error: null });
                }
              };
            },
            ilike: (column: string, pattern: string) => {
              this.calls.push({ table, action: "ilike", column, payload: pattern });
              return {
                order: (orderColumn: string) => {
                  this.calls.push({ table, action: "order", column: orderColumn });
                  return {
                    limit: (limit: number): QueryResult<typeof this.ipads> => {
                      this.calls.push({ table, action: "limit", payload: limit });
                      const needle = String(pattern).replaceAll("\\", "").replaceAll("%", "").toLowerCase();
                      return Promise.resolve({
                        data: this.ipads
                          .filter((ipad) => String(ipad[column as keyof typeof ipad]).toLowerCase().includes(needle))
                          .slice(0, limit),
                        error: null
                      });
                    }
                  };
                }
              };
            }
          };
          return builder;
        }
      };
    }

    if (table === "scanners") {
      return {
        insert: (payload: unknown) => {
          this.calls.push({ table, action: "insert", payload });
          return {
            select: (columns: string) => {
              this.calls.push({ table, action: "select", payload: columns });
              return {
                single: (): QueryResult<{ scanner_code: string }> =>
                  Promise.resolve(
                    this.scannerInsertError
                      ? { data: null, error: this.scannerInsertError }
                      : { data: { scanner_code: "scanner-01" }, error: null }
                  )
              };
            }
          };
        }
      };
    }

    throw new Error(`Unexpected table ${table}`);
  }
}

function asAdminSupabase(supabase: FakeSupabase): AdminDataSupabase {
  return supabase as unknown as AdminDataSupabase;
}

describe("admin data helpers", () => {
  it("escapes PostgREST search syntax before building ilike patterns", () => {
    expect(getPostgrestSearchPattern(" iPad%,()_* ")).toBe("%iPad\\%\\,\\(\\)\\_\\*%");
  });

  it("searches iPads through limited per-column ilike queries instead of unsafe or filters", async () => {
    const supabase = new FakeSupabase();

    await expect(getAdminIpads(asAdminSupabase(supabase), "001")).resolves.toEqual({
      ipads: [
        expect.objectContaining({
          id: "ipad-1",
          display_name: "YZES_IPAD9_001",
          cart: { cart_code: "01", name: "第 1 車" }
        })
      ]
    });

    expect(supabase.calls.some((call) => call.action === "or")).toBe(false);
    expect(supabase.calls.filter((call) => call.action === "ilike")).toEqual([
      { table: "ipads", action: "ilike", column: "display_name", payload: "%001%" },
      { table: "ipads", action: "ilike", column: "username", payload: "%001%" },
      { table: "ipads", action: "ilike", column: "serial_number", payload: "%001%" },
      { table: "ipads", action: "ilike", column: "udid", payload: "%001%" }
    ]);
  });

  it("loads the first 50 iPads ordered by display name when no query is provided", async () => {
    const supabase = new FakeSupabase();

    await expect(getAdminIpads(asAdminSupabase(supabase), "   ")).resolves.toEqual({
      ipads: expect.arrayContaining([expect.objectContaining({ display_name: "YZES_IPAD9_001" })])
    });
    expect(supabase.calls).toContainEqual({ table: "ipads", action: "order", column: "display_name" });
    expect(supabase.calls).toContainEqual({ table: "ipads", action: "limit", payload: 50 });
  });

  it("creates scanner tokens only when pepper and target cart are valid", async () => {
    const supabase = new FakeSupabase();

    const result = await createAdminScanner(
      asAdminSupabase(supabase),
      { scanner_code: "scanner-01", cart_code: "01", name: "第一車掃描器" },
      "pepper"
    );

    expect(result.scanner_code).toBe("scanner-01");
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const insertCall = supabase.calls.find((call) => call.table === "scanners" && call.action === "insert");
    expect(insertCall?.payload).toEqual({
      scanner_code: "scanner-01",
      cart_id: "cart-1",
      name: "第一車掃描器",
      token_hash: await createScannerTokenHash(result.token, "pepper")
    });
  });

  it("returns typed errors for scanner validation, missing config, missing carts, and duplicate carts", async () => {
    await expect(createAdminScanner(asAdminSupabase(new FakeSupabase()), { scanner_code: "", cart_code: "01" }, "pepper"))
      .rejects.toMatchObject({ status: 400, message: "scanner_code and cart_code are required" });

    await expect(
      createAdminScanner(asAdminSupabase(new FakeSupabase()), { scanner_code: "scanner-01", cart_code: "01" }, "   ")
    ).rejects.toMatchObject({ status: 500, message: "SCANNER_TOKEN_PEPPER is required" });

    const missingCartSupabase = new FakeSupabase();
    missingCartSupabase.carts = [];
    await expect(
      createAdminScanner(asAdminSupabase(missingCartSupabase), { scanner_code: "scanner-01", cart_code: "99" }, "pepper")
    ).rejects.toMatchObject({ status: 404, message: "Cart not found" });

    const duplicateSupabase = new FakeSupabase();
    duplicateSupabase.scannerInsertError = { message: "duplicate key", code: "23505" };
    await expect(
      createAdminScanner(asAdminSupabase(duplicateSupabase), { scanner_code: "scanner-01", cart_code: "01" }, "pepper")
    ).rejects.toEqual(new AdminDataError("Scanner already exists for this scanner code or cart", 409));
  });
});
