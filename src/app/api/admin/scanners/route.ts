import { NextRequest, NextResponse } from "next/server";

import { createAdminScanner, type AdminDataSupabase } from "@/lib/adminData";
import { assertAdminRequest } from "@/lib/adminAuth";
import { adminRouteErrorResponse } from "@/lib/adminRoute";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertAdminRequest(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient() as unknown as AdminDataSupabase;
    const result = await createAdminScanner(supabase, body ?? {}, process.env.SCANNER_TOKEN_PEPPER);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return adminRouteErrorResponse(error, "Failed to create scanner");
  }
}
