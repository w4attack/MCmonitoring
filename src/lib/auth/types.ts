export interface AdminUser {
  id: string;
  email: string | null;
}

export interface AdminSession {
  accessToken: string;
  expiresAt: number;
  user: AdminUser;
}

export type SignInOutcome =
  | { ok: true; session: AdminSession }
  | { ok: false; code: "invalid_credentials" | "rate_limited" | "unavailable" };

export type UserOutcome =
  | { ok: true; user: AdminUser }
  | { ok: false; code: "invalid_token" | "unavailable" };

export interface AdminAuthApi {
  signInWithPassword(email: string, password: string): Promise<SignInOutcome>;
  getUser(accessToken: string): Promise<UserOutcome>;
  revokeSession(accessToken: string): Promise<void>;
}
