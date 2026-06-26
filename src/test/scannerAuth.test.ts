import { describe, expect, it } from "vitest";

import { createScannerTokenHash, verifyScannerToken } from "../lib/scannerAuth";

describe("scanner token authentication", () => {
  const token = "scanner-cart-01-token";
  const pepper = "deployment-pepper";

  it("verifies the original scanner token", async () => {
    const hash = await createScannerTokenHash(token, pepper);

    await expect(verifyScannerToken(token, hash, pepper)).resolves.toBe(true);
  });

  it("rejects the wrong scanner token", async () => {
    const hash = await createScannerTokenHash(token, pepper);

    await expect(verifyScannerToken("wrong-token", hash, pepper)).resolves.toBe(false);
  });

  it("verifies a Bearer-prefixed scanner token case-insensitively", async () => {
    const hash = await createScannerTokenHash(token, pepper);

    await expect(verifyScannerToken(`bEaReR ${token}`, hash, pepper)).resolves.toBe(true);
  });

  it("ignores whitespace around scanner tokens", async () => {
    const hash = await createScannerTokenHash(`  ${token}  `, pepper);

    await expect(verifyScannerToken(`  ${token}  `, hash, pepper)).resolves.toBe(true);
  });

  it("rejects a scanner token with the wrong pepper", async () => {
    const hash = await createScannerTokenHash(token, pepper);

    await expect(verifyScannerToken(token, hash, "other-pepper")).resolves.toBe(false);
  });

  it("rejects empty normalized scanner tokens", async () => {
    await expect(createScannerTokenHash("Bearer   ", pepper)).rejects.toThrow("Scanner token cannot be empty");
  });

  it("rejects creating hashes with blank scanner token pepper", async () => {
    await expect(createScannerTokenHash(token, "   ")).rejects.toThrow("Scanner token pepper is required");
  });

  it("fails closed when verifying with blank scanner token pepper", async () => {
    const hash = await createScannerTokenHash(token, pepper);

    await expect(verifyScannerToken(token, hash, "   ")).resolves.toBe(false);
  });

  it("ignores whitespace around scanner token pepper", async () => {
    const hash = await createScannerTokenHash(token, `  ${pepper}  `);

    await expect(verifyScannerToken(token, hash, pepper)).resolves.toBe(true);
    await expect(verifyScannerToken(token, hash, `\n${pepper}\t`)).resolves.toBe(true);
  });

  it("returns false for malformed expected hashes", async () => {
    await expect(verifyScannerToken(token, "not-a-hex-hash", pepper)).resolves.toBe(false);
  });
});
