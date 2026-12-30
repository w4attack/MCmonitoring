import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AccountRepository,
  CreateUserInput,
  CreateUserResult,
  PublicUser,
  UserCredentials,
} from "./types";

const ERROR_PREFIX = "accountRepository";

interface DbError {
  code?: string;
  message?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function mapPublicUser(value: unknown): PublicUser | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!isRecord(candidate)) return null;
  if (typeof candidate.id !== "string" || typeof candidate.username !== "string") return null;
  return { id: candidate.id, username: candidate.username };
}

function mapCredentials(value: unknown): UserCredentials | null {
  if (!isRecord(value)) return null;
  const user = mapPublicUser(value);
  if (!user || typeof value.password_hash !== "string") return null;
  return { user, passwordHash: value.password_hash };
}

async function withContext<T>(method: string, action: () => Promise<T>): Promise<T> {
  const prefix = `${ERROR_PREFIX}: ${method}:`;
  try {
    return await action();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(prefix)) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${prefix} ${message}`, { cause: error });
  }
}

export function createSupabaseAccountRepository(client: SupabaseClient): AccountRepository {
  return {
    async createUser(input: CreateUserInput): Promise<CreateUserResult> {
      return withContext("createUser", async () => {
        const { data, error } = await client
          .from("user_accounts")
          .insert({
            username: input.username,
            username_key: input.usernameKey,
            password_hash: input.passwordHash,
          })
          .select("id, username")
          .single();
        if (error) {
          if ((error as DbError).code === "23505") return { outcome: "username_taken" };
          throw new Error(`${ERROR_PREFIX}: createUser: ${error.message}`);
        }
        const user = mapPublicUser(data);
        if (!user) throw new Error(`${ERROR_PREFIX}: createUser: invalid response`);
        return { outcome: "created", user };
      });
    },

    async findCredentialsByUsernameKey(usernameKey: string): Promise<UserCredentials | null> {
      return withContext("findCredentialsByUsernameKey", async () => {
        const { data, error } = await client
          .from("user_accounts")
          .select("id, username, password_hash")
          .eq("username_key", usernameKey)
          .maybeSingle();
        if (error) {
          throw new Error(`${ERROR_PREFIX}: findCredentialsByUsernameKey: ${error.message}`);
        }
        if (!data) return null;
        const credentials = mapCredentials(data);
        if (!credentials) {
          throw new Error(`${ERROR_PREFIX}: findCredentialsByUsernameKey: invalid response`);
        }
        return credentials;
      });
    },

    async findCredentialsByUserId(userId: string): Promise<UserCredentials | null> {
      return withContext("findCredentialsByUserId", async () => {
        const { data, error } = await client
          .from("user_accounts")
          .select("id, username, password_hash")
          .eq("id", userId)
          .maybeSingle();
        if (error) throw new Error(`${ERROR_PREFIX}: findCredentialsByUserId: ${error.message}`);
        if (!data) return null;
        const credentials = mapCredentials(data);
        if (!credentials) {
          throw new Error(`${ERROR_PREFIX}: findCredentialsByUserId: invalid response`);
        }
        return credentials;
      });
    },

    async updatePassword(userId: string, passwordHash: string): Promise<boolean> {
      return withContext("updatePassword", async () => {
        const { data, error } = await client
          .from("user_accounts")
          .update({ password_hash: passwordHash })
          .eq("id", userId)
          .select("id")
          .maybeSingle();
        if (error) throw new Error(`${ERROR_PREFIX}: updatePassword: ${error.message}`);
        return Boolean(data);
      });
    },

    async createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
      return withContext("createSession", async () => {
        const { error } = await client.from("user_sessions").insert({
          token_hash: tokenHash,
          user_id: userId,
          expires_at: expiresAt.toISOString(),
        });
        if (error) throw new Error(`${ERROR_PREFIX}: createSession: ${error.message}`);
      });
    },

    async findUserBySessionTokenHash(tokenHash: string, now: Date): Promise<PublicUser | null> {
      return withContext("findUserBySessionTokenHash", async () => {
        const { data, error } = await client
          .from("user_sessions")
          .select("user_accounts(id, username)")
          .eq("token_hash", tokenHash)
          .gt("expires_at", now.toISOString())
          .maybeSingle();
        if (error) {
          throw new Error(`${ERROR_PREFIX}: findUserBySessionTokenHash: ${error.message}`);
        }
        if (!data) return null;
        if (!isRecord(data)) return null;
        return mapPublicUser(data.user_accounts);
      });
    },

    async deleteSession(tokenHash: string): Promise<void> {
      return withContext("deleteSession", async () => {
        const { error } = await client
          .from("user_sessions")
          .delete()
          .eq("token_hash", tokenHash);
        if (error) throw new Error(`${ERROR_PREFIX}: deleteSession: ${error.message}`);
      });
    },

    async deleteSessionsForUser(userId: string): Promise<void> {
      return withContext("deleteSessionsForUser", async () => {
        const { error } = await client.from("user_sessions").delete().eq("user_id", userId);
        if (error) throw new Error(`${ERROR_PREFIX}: deleteSessionsForUser: ${error.message}`);
      });
    },
  };
}
