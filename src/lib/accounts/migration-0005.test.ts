import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/0005_account_atomic_rpcs.sql"),
  "utf8",
);

describe("0005_account_atomic_rpcs migration contract", () => {
  it("defines register_account as security definer inserting account and session in one function", () => {
    expect(sql).toMatch(
      /create or replace function public\.register_account\(\s*p_username text,\s*p_username_key text,\s*p_password_hash text,\s*p_token_hash text,\s*p_expires_at timestamptz\s*\)\s*returns table \(id uuid, username text\)\s*language plpgsql\s*security definer\s*set search_path = public/,
    );
    expect(sql).toMatch(/insert into public\.user_accounts \(username, username_key, password_hash\)/);
    expect(sql).toMatch(
      /insert into public\.user_sessions \(token_hash, user_id, expires_at\)\s+values \(p_token_hash, v_user\.id, p_expires_at\);/,
    );
  });

  it("defines change_account_password updating the hash, deleting old sessions and inserting the new one", () => {
    expect(sql).toMatch(
      /create or replace function public\.change_account_password\(\s*p_user_id uuid,\s*p_password_hash text,\s*p_token_hash text,\s*p_expires_at timestamptz\s*\)\s*returns table \(updated boolean\)\s*language plpgsql\s*security definer\s*set search_path = public/,
    );
    expect(sql).toMatch(/update public\.user_accounts\s+set password_hash = p_password_hash\s+where id = p_user_id;/);
    expect(sql).toMatch(
      /delete from public\.user_sessions where user_id = p_user_id;\s+insert into public\.user_sessions \(token_hash, user_id, expires_at\)\s+values \(p_token_hash, p_user_id, p_expires_at\);/,
    );
    expect(sql).toMatch(/if not found then\s+return query select false;\s+return;\s+end if;/);
  });

  it("revokes both RPCs from public roles and grants execute only to service_role", () => {
    for (const signature of [
      "register_account(text, text, text, text, timestamptz)",
      "change_account_password(uuid, text, text, timestamptz)",
    ]) {
      const escaped = signature.replace(/[()]/g, "\\$&");
      expect(sql).toMatch(new RegExp(`revoke all on function public\\.${escaped} from public;`));
      expect(sql).toMatch(
        new RegExp(`revoke all on function public\\.${escaped} from anon, authenticated;`),
      );
      expect(sql).toMatch(
        new RegExp(`grant execute on function public\\.${escaped} to service_role;`),
      );
    }
  });
});
