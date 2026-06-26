import { NextRequest, NextResponse } from "next/server";

import { assertAdminRequest } from "@/lib/adminAuth";
import { adminRouteErrorResponse } from "@/lib/adminRoute";
import { createServiceSupabaseClient } from "@/lib/supabase";
import { recalculateCartStatuses, type StatusRecalculationSupabase } from "@/lib/statusRecalculation";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertAdminRequest(request);

    const supabase = createServiceSupabaseClient() as unknown as StatusRecalculationSupabase;
    const result = await recalculateCartStatuses(supabase);

    return NextResponse.json(result);
  } catch (error) {
    return adminRouteErrorResponse(error, "Cart status recalculation failed");
  }
}
