import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminDataError } from "../lib/adminData";
import { adminRouteErrorResponse } from "../lib/adminRoute";

async function responseBody(response: Response): Promise<{ error: string }> {
  return (await response.json()) as { error: string };
}

describe("adminRouteErrorResponse", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps unauthorized admin requests to 401 with the expected message", async () => {
    const response = adminRouteErrorResponse(
      new Error("Unauthorized admin request"),
      "Failed to create scanner"
    );

    await expect(responseBody(response)).resolves.toEqual({ error: "Unauthorized admin request" });
    expect(response.status).toBe(401);
  });

  it("maps validation errors to 400 with the validation message", async () => {
    const response = adminRouteErrorResponse(
      new AdminDataError("scanner_code and cart_code are required", 400),
      "Failed to create scanner"
    );

    await expect(responseBody(response)).resolves.toEqual({ error: "scanner_code and cart_code are required" });
    expect(response.status).toBe(400);
  });

  it("maps not found errors to 404 with the data-layer message", async () => {
    const response = adminRouteErrorResponse(new AdminDataError("Cart not found", 404), "Failed to create scanner");

    await expect(responseBody(response)).resolves.toEqual({ error: "Cart not found" });
    expect(response.status).toBe(404);
  });

  it("maps conflict errors to 409 with the data-layer message", async () => {
    const response = adminRouteErrorResponse(
      new AdminDataError("Scanner already exists for this scanner code or cart", 409),
      "Failed to create scanner"
    );

    await expect(responseBody(response)).resolves.toEqual({
      error: "Scanner already exists for this scanner code or cart"
    });
    expect(response.status).toBe(409);
  });

  it("maps config errors to 500 with the fallback message and without config internals", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = adminRouteErrorResponse(
      new AdminDataError("SCANNER_TOKEN_PEPPER is required", 500),
      "Failed to create scanner"
    );

    const body = await responseBody(response);
    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "Failed to create scanner" });
    expect(body.error).not.toContain("SCANNER_TOKEN_PEPPER");
  });

  it("maps Supabase/internal errors to 500 with the fallback message and logs the internal error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = adminRouteErrorResponse(
      new Error("Supabase insert scanner failed: relation scanners does not exist db.schema details"),
      "Failed to create scanner"
    );

    const body = await responseBody(response);
    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "Failed to create scanner" });
    expect(body.error).not.toContain("Supabase");
    expect(body.error).not.toContain("relation scanners");
    expect(consoleError).toHaveBeenCalledWith("Admin route error", expect.any(Error));
  });

  it("maps import persistence internals to 500 with the fallback message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = adminRouteErrorResponse(
      new Error("Missing persisted cart for CART-01"),
      "Import failed"
    );

    const body = await responseBody(response);
    expect(response.status).toBe(500);
    expect(body).toEqual({ error: "Import failed" });
    expect(body.error).not.toContain("Missing persisted cart");
    expect(body.error).not.toContain("CART-01");
  });
});
