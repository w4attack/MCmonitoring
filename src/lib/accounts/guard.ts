import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseAccountRepository } from "./repository";
import { resolveAccountSession } from "./service";
import { USER_SESSION_COOKIE } from "./session";
import type { PublicUser } from "./types";

async function loadRequestUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(USER_SESSION_COOKIE)?.value;
  if (!sessionToken) return null;
  return resolveAccountSession(sessionToken, {
    repository: createSupabaseAccountRepository(createAdminClient()),
  });
}

export const getRequestUser = cache(loadRequestUser);

export async function getCurrentUser(): Promise<PublicUser | null> {
  try {
    return await getRequestUser();
  } catch {
    return null;
  }
}

export async function requireAccountPage(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (user) return user;
  redirect("/login");
}
