import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/0006_account_username_checks.sql"),
  "utf8",
);

describe("0006_account_username_checks migration contract", () => {
  it("constrains username format and username_key format/lowercase consistency", () => {
    expect(sql).toMatch(
      /alter table public\.user_accounts\s+add constraint user_accounts_username_format_check\s+check \(username ~ '\^\[A-Za-z0-9_\]\{3,20\}\$'\),\s+add constraint user_accounts_username_key_format_check\s+check \(username_key ~ '\^\[a-z0-9_\]\{3,20\}\$'\),\s+add constraint user_accounts_username_key_lower_check\s+check \(username_key = lower\(username\)\);/,
    );
  });
});
