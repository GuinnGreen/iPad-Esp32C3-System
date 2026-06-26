import { NextRequest, NextResponse } from "next/server";

import { assertAdminRequest } from "@/lib/adminAuth";
import { adminRouteErrorResponse } from "@/lib/adminRoute";
import { parseAssetCsv } from "@/lib/assetImport";
import { persistImportPreview, type ImportPersistenceSupabase } from "@/lib/importPersistence";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    assertAdminRequest(request);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized admin request") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    return adminRouteErrorResponse(error, "Import failed");
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = String(formData.get("mode") ?? "preview");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Multipart file field is required" }, { status: 400 });
    }
    if (mode !== "preview" && mode !== "apply") {
      return NextResponse.json({ error: "Invalid import mode" }, { status: 400 });
    }

    const csvText = await file.text();
    const preview = parseAssetCsv(csvText);

    if (mode === "preview") {
      return NextResponse.json({
        applied: false,
        cartCount: preview.carts.length,
        ipadCount: preview.ipads.length,
        errors: preview.errors,
        warnings: preview.warnings,
        carts: preview.carts,
        sampleIpads: preview.ipads.slice(0, 20)
      });
    }

    if (preview.errors.length > 0) {
      return NextResponse.json(
        {
          applied: false,
          errors: preview.errors,
          warnings: preview.warnings
        },
        { status: 400 }
      );
    }

    const supabase = createServiceSupabaseClient();
    const result = await persistImportPreview(supabase as unknown as ImportPersistenceSupabase, preview);

    return NextResponse.json({
      applied: true,
      cartCount: result.cartCount,
      ipadCount: result.ipadCount,
      warnings: preview.warnings
    });
  } catch (error) {
    if (error instanceof Error && !isServerImportError(error)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return adminRouteErrorResponse(error, "Import failed");
  }
}

function isServerImportError(error: Error): boolean {
  return (
    error.message === "NEXT_PUBLIC_SUPABASE_URL is required" ||
    error.message === "SUPABASE_SERVICE_ROLE_KEY is required" ||
    error.message.startsWith("Supabase ") ||
    error.message.startsWith("Missing persisted cart")
  );
}
