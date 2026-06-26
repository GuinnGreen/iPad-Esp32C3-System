import { NextRequest, NextResponse } from "next/server";

import { assertAdminRequest } from "@/lib/adminAuth";
import { adminRouteErrorResponse } from "@/lib/adminRoute";
import { getDashboardCartDetail, type DashboardDataSupabase } from "@/lib/dashboardData";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    assertAdminRequest(request);

    const cartCode = request.nextUrl.searchParams.get("cart_code")?.trim() ?? "";
    if (cartCode.length === 0) {
      return NextResponse.json({ error: "cart_code is required" }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient() as unknown as DashboardDataSupabase;
    const result = await getDashboardCartDetail(supabase, cartCode);

    return NextResponse.json(result);
  } catch (error) {
    return adminRouteErrorResponse(error, "Cart detail failed");
  }
}
