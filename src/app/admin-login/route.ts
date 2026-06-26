import { NextRequest, NextResponse } from "next/server";

import {
  adminPageCookieName,
  adminSecretsMatch,
  isAdminSecretConfigured
} from "@/lib/pageAuth";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const submittedSecret = String(formData.get("admin_secret") ?? "");
  const expectedSecret = process.env.ADMIN_SHARED_SECRET?.trim() ?? "";
  const response = NextResponse.redirect(new URL("/", request.url), { status: 303 });

  if (isAdminSecretConfigured() && adminSecretsMatch(submittedSecret, expectedSecret)) {
    response.cookies.set(adminPageCookieName, submittedSecret, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/"
    });
  }

  return response;
}

export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
