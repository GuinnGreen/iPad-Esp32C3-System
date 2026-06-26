import { NextResponse } from "next/server";

import { AdminDataError } from "./adminData";

export function adminRouteErrorResponse(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof AdminDataError) {
    if (isClientErrorStatus(error.status)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    logAdminRouteError(error);
    return NextResponse.json({ error: fallbackMessage }, { status: 500 });
  }

  if (error instanceof Error && error.message === "Unauthorized admin request") {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  if (error instanceof Error && isServerError(error)) {
    logAdminRouteError(error);
    return NextResponse.json({ error: fallbackMessage }, { status: 500 });
  }

  logAdminRouteError(error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

function isClientErrorStatus(status: number): boolean {
  return status === 400 || status === 404 || status === 409;
}

function logAdminRouteError(error: unknown): void {
  console.error("Admin route error", error);
}

function isServerError(error: Error): boolean {
  return (
    error.message === "ADMIN_SHARED_SECRET is required" ||
    error.message === "NEXT_PUBLIC_SUPABASE_URL is required" ||
    error.message === "SUPABASE_SERVICE_ROLE_KEY is required" ||
    error.message === "SCANNER_TOKEN_PEPPER is required" ||
    error.message.startsWith("Supabase ") ||
    error.message.startsWith("Missing persisted cart")
  );
}
