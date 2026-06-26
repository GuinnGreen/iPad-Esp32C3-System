import { NextRequest, NextResponse } from "next/server";

import { getAdminIpads, type AdminDataSupabase } from "@/lib/adminData";
import { assertAdminRequest } from "@/lib/adminAuth";
import { adminRouteErrorResponse } from "@/lib/adminRoute";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    assertAdminRequest(request);
    const supabase = createServiceSupabaseClient() as unknown as AdminDataSupabase;
    const result = await getAdminIpads(supabase, request.nextUrl.searchParams.get("q"));

    return NextResponse.json(result);
  } catch (error) {
    return adminRouteErrorResponse(error, "Failed to load iPads");
  }
}
