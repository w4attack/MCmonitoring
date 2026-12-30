import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const initSql = readFileSync(resolve(process.cwd(), "supabase/migrations/0001_init.sql"), "utf8");
const usageSql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/0002_api_usage_increment.sql"),
  "utf8",
);
const rateAndStatsSql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/0003_rate_limit_and_daily_stats_rpc.sql"),
  "utf8",
);
const accountsSql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/0004_user_accounts.sql"),
  "utf8",
);

const tables = [
  "servers",
  "server_checks",
  "server_daily_stats",
  "votes",
  "api_keys",
  "api_usage_daily",
  "site_settings",
];

describe("database security contracts", () => {
  it("enables RLS on every public table", () => {
    for (const table of tables) {
      expect(initSql).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security;`),
      );
    }
  });

  it("revokes default table and sequence access from anon/authenticated", () => {
    expect(initSql).toMatch(
      /revoke all on all tables in schema public from anon, authenticated;/,
    );
    expect(initSql).toMatch(
      /revoke all on all sequences in schema public from anon, authenticated;/,
    );
  });

  it("replaces public server table select with public-column grants only", () => {
    expect(accountsSql).toMatch(/revoke select on table public\.servers from anon, authenticated;/);
    expect(accountsSql).toMatch(
      /grant select \(id, slug, name, ip, port, edition, description, tags, website_url, discord_url, status, verified, featured, created_at, updated_at\) on table public\.servers to anon, authenticated;/,
    );
    expect(accountsSql).not.toMatch(/grant select on (table )?public\.servers to anon, authenticated;/);
    expect(accountsSql).not.toMatch(
      /grant select[^\n]*(contact_email|submitted_by|submitted_username|reject_reason)/,
    );
  });

  it("keeps the usage-increment function security definer and service-role only", () => {
    expect(usageSql).toMatch(/security definer/);
    expect(usageSql).toMatch(/set search_path = public/);
    expect(usageSql).toMatch(
      /revoke all on function public\.increment_api_usage\(uuid, date\) from public;/,
    );
    expect(usageSql).toMatch(
      /revoke all on function public\.increment_api_usage\(uuid, date\) from anon, authenticated;/,
    );
    expect(usageSql).toMatch(
      /grant execute on function public\.increment_api_usage\(uuid, date\) to service_role;/,
    );
  });

  it("protects rate limit storage and both new RPCs as service-role only", () => {
    expect(rateAndStatsSql).toMatch(
      /alter table public\.rate_limit_hits enable row level security;/,
    );
    expect(rateAndStatsSql).toMatch(
      /revoke all on table public\.rate_limit_hits from public, anon, authenticated;/,
    );
    expect(rateAndStatsSql).toMatch(
      /grant all on table public\.rate_limit_hits to service_role;/,
    );

    for (const signature of ["text, integer, integer", "uuid, date"]) {
      const name =
        signature === "text, integer, integer" ? "consume_rate_limit" : "refresh_server_daily_stats";
      expect(rateAndStatsSql).toMatch(
        new RegExp(`create or replace function public\\.${name}\\([\\s\\S]*?\\)\\s*returns`),
      );
      expect(rateAndStatsSql).toMatch(
        new RegExp(`revoke all on function public\\.${name}\\(${signature}\\) from public;`),
      );
      expect(rateAndStatsSql).toMatch(
        new RegExp(
          `revoke all on function public\\.${name}\\(${signature}\\) from anon, authenticated;`,
        ),
      );
      expect(rateAndStatsSql).toMatch(
        new RegExp(`grant execute on function public\\.${name}\\(${signature}\\) to service_role;`),
      );
    }
    expect(rateAndStatsSql).toMatch(/security definer/g);
    expect(rateAndStatsSql).toMatch(/set search_path = public/g);
  });
});
