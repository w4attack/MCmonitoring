import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/0004_user_accounts.sql"),
  "utf8",
);

const PUBLIC_SERVER_COLUMNS = [
  "id",
  "slug",
  "name",
  "ip",
  "port",
  "edition",
  "description",
  "tags",
  "website_url",
  "discord_url",
  "status",
  "verified",
  "featured",
  "created_at",
  "updated_at",
];

const PRIVATE_SERVER_COLUMNS = [
  "contact_email",
  "submitted_by",
  "submitted_username",
  "reject_reason",
];

describe("0004_user_accounts migration contract", () => {
  it("creates user_accounts and user_sessions with keys, trigger and indexes", () => {
    const accounts = sql.match(/create table public\.user_accounts \(([\s\S]*?)\);/)?.[1] ?? "";
    expect(accounts).toMatch(/id uuid primary key default gen_random_uuid\(\)/);
    expect(accounts).toMatch(/username text not null/);
    expect(accounts).toMatch(/username_key text not null unique/);
    expect(accounts).toMatch(/password_hash text not null/);
    expect(accounts).toMatch(/created_at timestamptz not null default now\(\)/);
    expect(accounts).toMatch(/updated_at timestamptz not null default now\(\)/);

    const sessions = sql.match(/create table public\.user_sessions \(([\s\S]*?)\);/)?.[1] ?? "";
    expect(sessions).toMatch(/token_hash text primary key/);
    expect(sessions).toMatch(
      /user_id uuid not null references public\.user_accounts \(id\) on delete cascade/,
    );
    expect(sessions).toMatch(/created_at timestamptz not null default now\(\)/);
    expect(sessions).toMatch(/expires_at timestamptz not null/);

    expect(sql).toMatch(
      /create trigger user_accounts_set_updated_at\s+before update on public\.user_accounts\s+for each row execute function public\.set_updated_at\(\);/,
    );
    expect(sql).toMatch(/create index user_sessions_user_id_idx on public\.user_sessions \(user_id\);/);
    expect(sql).toMatch(
      /create index user_sessions_expires_at_idx on public\.user_sessions \(expires_at\);/,
    );
  });

  it("adds server attribution columns and makes contact_email nullable", () => {
    expect(sql).toMatch(
      /alter table public\.servers\s+add column submitted_by uuid references public\.user_accounts \(id\) on delete set null,\s+add column submitted_username text;/,
    );
    expect(sql).toMatch(/alter table public\.servers alter column contact_email drop not null;/);
  });

  it("inserts the default submission_contact_mode optional setting", () => {
    expect(sql).toMatch(
      /insert into public\.site_settings \(key, value\)\s+values \('submission_contact_mode', '"optional"'::jsonb\)\s+on conflict \(key\) do nothing;/,
    );
  });

  it("enables RLS and keeps both account tables service-role only", () => {
    for (const table of ["user_accounts", "user_sessions"]) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${table} enable row level security;`));
      expect(sql).toMatch(
        new RegExp(`revoke all on table public\\.${table} from public, anon, authenticated;`),
      );
      expect(sql).toMatch(new RegExp(`grant all on table public\\.${table} to service_role;`));
    }
  });

  it("replaces table select on servers with exact public column grants", () => {
    expect(sql).toMatch(/revoke select on table public\.servers from anon, authenticated;/);

    const match = sql.match(
      /grant select \(([^)]+)\) on table public\.servers to anon, authenticated;/,
    );
    expect(match).not.toBeNull();
    const grantedColumns = (match?.[1] ?? "")
      .split(",")
      .map((column) => column.trim())
      .filter(Boolean);

    expect(grantedColumns).toEqual(PUBLIC_SERVER_COLUMNS);
    for (const hidden of PRIVATE_SERVER_COLUMNS) {
      expect(grantedColumns).not.toContain(hidden);
    }
  });
});
