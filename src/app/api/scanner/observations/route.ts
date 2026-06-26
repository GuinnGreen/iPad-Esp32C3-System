import { NextRequest, NextResponse } from "next/server";

import {
  handleScannerObservations,
  ScannerIngestionError,
  type ScannerIngestionSupabase
} from "@/lib/scannerIngestion";
import { parseObservationPayload } from "@/lib/scannerPayload";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const payload = parseObservationPayload(await request.json());
    const supabase = createServiceSupabaseClient() as unknown as ScannerIngestionSupabase;
    const result = await handleScannerObservations(
      supabase,
      request.headers.get("authorization"),
      process.env.SCANNER_TOKEN_PEPPER,
      payload
    );

    return NextResponse.json(result);
  } catch (error) {
    return scannerErrorResponse(error, "Scanner observations failed");
  }
}

function scannerErrorResponse(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof ScannerIngestionError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Error) {
    const status = isServerScannerError(error) ? 500 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

function isServerScannerError(error: Error): boolean {
  return (
    error.message === "NEXT_PUBLIC_SUPABASE_URL is required" ||
    error.message === "SUPABASE_SERVICE_ROLE_KEY is required" ||
    error.message.startsWith("Supabase ")
  );
}
