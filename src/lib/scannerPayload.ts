import { z } from "zod";

const timestampSchema = z.string().datetime({ offset: true });
const scannerIdSchema = z.string().trim().min(3);
const firmwareVersionSchema = z.string().trim().min(1);
const bleAddressPattern = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i;

const heartbeatSchema = z.object({
  scanner_id: scannerIdSchema,
  firmware_version: firmwareVersionSchema,
  timestamp: timestampSchema
});

const bleIdentifierSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (typeof value !== "string") {
      return null;
    }

    const trimmedValue = value.trim();
    return trimmedValue.length > 0 ? trimmedValue : null;
  });

const bleAddressSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value, context) => {
    if (typeof value !== "string") {
      return null;
    }

    const trimmedValue = value.trim();
    if (trimmedValue.length === 0) {
      return null;
    }

    if (!bleAddressPattern.test(trimmedValue)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid BLE address"
      });
      return z.NEVER;
    }

    return trimmedValue.toUpperCase();
  });

const observationSchema = z
  .object({
    ble_name: bleIdentifierSchema,
    ble_address: bleAddressSchema,
    rssi: z.number().int().min(-127).max(-1)
  })
  .refine((observation) => observation.ble_name !== null || observation.ble_address !== null);

const observationPayloadSchema = z.object({
  scanner_id: scannerIdSchema,
  timestamp: timestampSchema,
  observations: z.array(observationSchema).max(300)
});

export type HeartbeatPayload = {
  scannerId: string;
  firmwareVersion: string;
  timestamp: string;
};

export type ObservationPayload = {
  scannerId: string;
  timestamp: string;
  observations: Array<{
    bleName: string | null;
    bleAddress: string | null;
    rssi: number;
  }>;
};

export function parseHeartbeatPayload(input: unknown): HeartbeatPayload {
  const parsed = heartbeatSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Invalid scanner heartbeat payload");
  }

  return {
    scannerId: parsed.data.scanner_id,
    firmwareVersion: parsed.data.firmware_version,
    timestamp: parsed.data.timestamp
  };
}

export function parseObservationPayload(input: unknown): ObservationPayload {
  const parsed = observationPayloadSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Invalid scanner observation payload");
  }

  return {
    scannerId: parsed.data.scanner_id,
    timestamp: parsed.data.timestamp,
    observations: parsed.data.observations.map((observation) => ({
      bleName: observation.ble_name,
      bleAddress: observation.ble_address,
      rssi: observation.rssi
    }))
  };
}
