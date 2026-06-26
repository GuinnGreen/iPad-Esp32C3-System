export type ExpectedIpad = {
  id: string;
  displayName: string;
  role: "student" | "teacher" | "special";
};

export type RecentObservation = {
  matchedIpadId: string | null;
  bleName: string | null;
  rssi: number;
  observedAt: Date;
  confidence: number;
};

export type CartStatusInput = {
  now: Date;
  cartCode: string;
  expectedIpads: ExpectedIpad[];
  scannerLastSeenAt: Date | null;
  observations: RecentObservation[];
  scannerOnlineThresholdMs?: number;
  presentWindowMs?: number;
};

export type CartStatusResult = {
  cartCode: string;
  expectedCount: number;
  likelyPresentCount: number;
  suspectedMissingCount: number;
  unexpectedCount: number;
  scannerOnline: boolean;
  status: "normal" | "warning" | "offline";
  details: {
    suspectedMissing: string[];
    likelyPresent: string[];
    unexpectedBleNames: string[];
    misplacedIpads: string[];
  };
};

const defaultScannerOnlineThresholdMs = 2 * 60 * 1000;
const defaultPresentWindowMs = 5 * 60 * 1000;
const minimumPresentConfidence = 0.5;

export function calculateCartStatus(input: CartStatusInput): CartStatusResult {
  const scannerOnlineThresholdMs = input.scannerOnlineThresholdMs ?? defaultScannerOnlineThresholdMs;
  const presentWindowMs = input.presentWindowMs ?? defaultPresentWindowMs;
  const nowTime = input.now.getTime();

  const scannerAgeMs = input.scannerLastSeenAt === null ? null : nowTime - input.scannerLastSeenAt.getTime();
  const scannerOnline = scannerAgeMs !== null && scannerAgeMs >= 0 && scannerAgeMs <= scannerOnlineThresholdMs;

  const recentObservations = input.observations.filter((observation) => {
    const ageMs = nowTime - observation.observedAt.getTime();
    return ageMs >= 0 && ageMs <= presentWindowMs;
  });
  const expectedIpadIds = new Set(input.expectedIpads.map((ipad) => ipad.id));
  const presentIpadIds = new Set(
    recentObservations
      .filter(
        (observation) =>
          observation.matchedIpadId !== null &&
          observation.confidence >= minimumPresentConfidence &&
          expectedIpadIds.has(observation.matchedIpadId)
      )
      .map((observation) => observation.matchedIpadId as string)
  );

  const likelyPresent = input.expectedIpads
    .filter((ipad) => presentIpadIds.has(ipad.id))
    .map((ipad) => ipad.displayName);
  const suspectedMissing = input.expectedIpads
    .filter((ipad) => !presentIpadIds.has(ipad.id))
    .map((ipad) => ipad.displayName);
  const unexpectedBleNames = Array.from(
    new Set(
      recentObservations
        .filter((observation) => observation.matchedIpadId === null)
        .map((observation) => observation.bleName ?? "unknown")
    )
  );
  const misplacedIpads = Array.from(
    new Set(
      recentObservations
        .filter(
          (observation) =>
            observation.matchedIpadId !== null && expectedIpadIds.has(observation.matchedIpadId) === false
        )
        .map((observation) => observation.bleName ?? (observation.matchedIpadId as string))
    )
  );

  const status =
    scannerOnline === false
      ? "offline"
      : suspectedMissing.length === 0 && unexpectedBleNames.length === 0 && misplacedIpads.length === 0
        ? "normal"
        : "warning";

  return {
    cartCode: input.cartCode,
    expectedCount: input.expectedIpads.length,
    likelyPresentCount: likelyPresent.length,
    suspectedMissingCount: suspectedMissing.length,
    unexpectedCount: unexpectedBleNames.length + misplacedIpads.length,
    scannerOnline,
    status,
    details: {
      suspectedMissing,
      likelyPresent,
      unexpectedBleNames,
      misplacedIpads
    }
  };
}
