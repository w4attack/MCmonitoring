import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions } from "@/lib/auth/config";
import { adminLoginErrorStatus, authenticateAdmin } from "@/lib/auth/service";
import { createSupabaseAuthApi } from "@/lib/auth/supabase-rest";

export async function POST(request: Request): Promise<Response> {
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  const result = await authenticateAdmin(payload, { api: createSupabaseAuthApi() });
  if (result.status !== "success") {
    const body =
      result.status === "invalid_input"
        ? { error: result.error, errors: result.errors }
        : { error: result.error };
    return NextResponse.json(body, { status: adminLoginErrorStatus(result.status) });
  }

  const response = NextResponse.json({ ok: true, email: result.email });
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    result.accessToken,
    adminSessionCookieOptions(result.expiresAt),
  );
  return response;
}
