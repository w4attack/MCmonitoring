import { cookies } from "next/headers";
import { USER_SESSION_COOKIE, handleLogout } from "@/lib/accounts";

export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  return handleLogout({
    sessionToken: cookieStore.get(USER_SESSION_COOKIE)?.value ?? null,
  });
}
