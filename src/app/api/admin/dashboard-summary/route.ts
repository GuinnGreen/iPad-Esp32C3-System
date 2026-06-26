import { NextRequest, NextResponse } from "next/server";

import { assertAdminRequest } from "@/lib/adminAuth";
import { adminRouteErrorResponse } from "@/lib/adminRoute";
import { getDashboardSummary, type DashboardDataSupabase } from "@/lib/dashboardData";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    assertAdminRequest(request);

    const supabase = createServiceSupabaseClient() as unknown as DashboardDataSupabase;
    const result = await getDashboardSummary(supabase);

    return NextResponse.json(result);
  } catch (error) {
    return adminRouteErrorResponse(error, "Dashboard summary failed");
  }
}
