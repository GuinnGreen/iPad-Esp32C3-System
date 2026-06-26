import { NextResponse } from "next/server";

import { AdminDataError } from "./adminData";

export function adminRouteErrorResponse(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof AdminDataError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof Error) {
    if (error.message === "Unauthorized admin request") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    if (isServerError(error)) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

function isServerError(error: Error): boolean {
  return (
    error.message === "ADMIN_SHARED_SECRET is required" ||
    error.message === "NEXT_PUBLIC_SUPABASE_URL is required" ||
    error.message === "SUPABASE_SERVICE_ROLE_KEY is required" ||
    error.message === "SCANNER_TOKEN_PEPPER is required" ||
    error.message.startsWith("Supabase ")
  );
}
