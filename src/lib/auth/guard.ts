import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_LOGIN_PATH, ADMIN_SESSION_COOKIE } from "./config";
import {
  resolveAdminSession,
  toAdminApiAuth,
  type AdminApiAuthResult,
  type AdminSessionState,
} from "./service";
import { createSupabaseAuthApi } from "./supabase-rest";

export const getCurrentAdmin = cache(async (): Promise<AdminSessionState> => {
  const cookieStore = await cookies();
  return resolveAdminSession(cookieStore.get(ADMIN_SESSION_COOKIE)?.value, {
    api: createSupabaseAuthApi(),
  });
});

export async function getAdminApiAuth(): Promise<AdminApiAuthResult> {
  return toAdminApiAuth(await getCurrentAdmin());
}

export async function requireAdminPage(): Promise<
  Extract<AdminSessionState, { status: "authenticated" }>
> {
  const state = await getCurrentAdmin();
  if (state.status === "authenticated") return state;
  const reason = state.status === "unauthenticated" ? "" : `?reason=${state.status}`;
  redirect(`${ADMIN_LOGIN_PATH}${reason}`);
}
