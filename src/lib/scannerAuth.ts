import { createHash, timingSafeEqual } from "crypto";

const scannerTokenHashPattern = /^[0-9a-f]{64}$/i;

function normalizeScannerToken(token: string): string {
  return token.trim().replace(/^bearer(?:\s+|$)/i, "").trim();
}

function hashScannerToken(normalizedToken: string, pepper: string): string {
  return createHash("sha256").update(`${pepper}:${normalizedToken}`).digest("hex");
}

export async function createScannerTokenHash(token: string, pepper: string): Promise<string> {
  const normalizedToken = normalizeScannerToken(token);
  if (normalizedToken.length === 0) {
    throw new Error("Scanner token cannot be empty");
  }

  return hashScannerToken(normalizedToken, pepper);
}

export async function verifyScannerToken(inputToken: string, expectedHash: string, pepper: string): Promise<boolean> {
  const normalizedToken = normalizeScannerToken(inputToken);
  if (normalizedToken.length === 0 || !scannerTokenHashPattern.test(expectedHash)) {
    return false;
  }

  const inputHash = hashScannerToken(normalizedToken, pepper);
  const inputHashBuffer = Buffer.from(inputHash, "hex");
  const expectedHashBuffer = Buffer.from(expectedHash, "hex");

  if (inputHashBuffer.length !== expectedHashBuffer.length) {
    return false;
  }

  return timingSafeEqual(inputHashBuffer, expectedHashBuffer);
}
