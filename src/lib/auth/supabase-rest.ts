import type { AdminAuthApi, AdminUser } from "./types";

interface SupabaseAuthConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseAuthConfig(
  env: { NEXT_PUBLIC_SUPABASE_URL?: string; NEXT_PUBLIC_SUPABASE_ANON_KEY?: string } = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
): SupabaseAuthConfig | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

function parseUser(value: unknown): AdminUser | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id) return null;
  return {
    id: record.id,
    email: typeof record.email === "string" ? record.email : null,
  };
}

function unavailableApi(): AdminAuthApi {
  return {
    signInWithPassword: async () => ({ ok: false, code: "unavailable" }),
    getUser: async () => ({ ok: false, code: "unavailable" }),
    revokeSession: async () => {},
  };
}

export function createSupabaseAuthApi(config: SupabaseAuthConfig | null = getSupabaseAuthConfig()): AdminAuthApi {
  if (!config) return unavailableApi();
  const { url, anonKey } = config;

  return {
    async signInWithPassword(email, password) {
      try {
        const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
          method: "POST",
          headers: {
            apikey: anonKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email, password }),
          cache: "no-store",
        });

        if (!response.ok) {
          if (response.status === 429) return { ok: false, code: "rate_limited" };
          if (response.status === 400 || response.status === 401) {
            return { ok: false, code: "invalid_credentials" };
          }
          return { ok: false, code: "unavailable" };
        }

        const payload: unknown = await response.json();
        if (!payload || typeof payload !== "object") {
          return { ok: false, code: "unavailable" };
        }
        const record = payload as Record<string, unknown>;
        const user = parseUser(record.user);
        if (typeof record.access_token !== "string" || !record.access_token || !user) {
          return { ok: false, code: "unavailable" };
        }

        const expiresAt =
          typeof record.expires_at === "number"
            ? record.expires_at
            : Math.floor(Date.now() / 1000) +
              (typeof record.expires_in === "number" ? record.expires_in : 3600);

        return {
          ok: true,
          session: { accessToken: record.access_token, expiresAt, user },
        };
      } catch {
        return { ok: false, code: "unavailable" };
      }
    },

    async getUser(accessToken) {
      try {
        const response = await fetch(`${url}/auth/v1/user`, {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        });

        if (response.status === 400 || response.status === 401 || response.status === 403) {
          return { ok: false, code: "invalid_token" };
        }
        if (!response.ok) return { ok: false, code: "unavailable" };

        const user = parseUser(await response.json());
        if (!user) return { ok: false, code: "invalid_token" };
        return { ok: true, user };
      } catch {
        return { ok: false, code: "unavailable" };
      }
    },

    async revokeSession(accessToken) {
      try {
        await fetch(`${url}/auth/v1/logout?scope=local`, {
          method: "POST",
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        });
      } catch {
        return;
      }
    },
  };
}
