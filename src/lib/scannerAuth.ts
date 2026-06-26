import { createHash, timingSafeEqual } from "crypto";

const scannerTokenHashPattern = /^[0-9a-f]{64}$/i;

function normalizeScannerToken(token: string): string {
  return token.trim().replace(/^bearer(?:\s+|$)/i, "").trim();
}

function normalizeScannerTokenPepper(pepper: string): string {
  return pepper.trim();
}

function hashScannerToken(normalizedToken: string, pepper: string): string {
  return createHash("sha256").update(`${pepper}:${normalizedToken}`).digest("hex");
}

export async function createScannerTokenHash(token: string, pepper: string): Promise<string> {
  const normalizedToken = normalizeScannerToken(token);
  const normalizedPepper = normalizeScannerTokenPepper(pepper);
  if (normalizedToken.length === 0) {
    throw new Error("Scanner token cannot be empty");
  }
  if (normalizedPepper.length === 0) {
    throw new Error("Scanner token pepper is required");
  }

  return hashScannerToken(normalizedToken, normalizedPepper);
}

export async function verifyScannerToken(inputToken: string, expectedHash: string, pepper: string): Promise<boolean> {
  const normalizedToken = normalizeScannerToken(inputToken);
  const normalizedPepper = normalizeScannerTokenPepper(pepper);
  if (normalizedToken.length === 0 || normalizedPepper.length === 0 || !scannerTokenHashPattern.test(expectedHash)) {
    return false;
  }

  const inputHash = hashScannerToken(normalizedToken, normalizedPepper);
  const inputHashBuffer = Buffer.from(inputHash, "hex");
  const expectedHashBuffer = Buffer.from(expectedHash, "hex");

  if (inputHashBuffer.length !== expectedHashBuffer.length) {
    return false;
  }

  return timingSafeEqual(inputHashBuffer, expectedHashBuffer);
}
