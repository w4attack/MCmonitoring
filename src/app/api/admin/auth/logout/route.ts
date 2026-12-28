import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, adminClearSessionCookieOptions } from "@/lib/auth/config";
import { createSupabaseAuthApi } from "@/lib/auth/supabase-rest";

export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (token) {
    await createSupabaseAuthApi().revokeSession(token);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", adminClearSessionCookieOptions());
  return response;
}
