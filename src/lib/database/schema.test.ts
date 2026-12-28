import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("database schema edge-case contracts", () => {
  const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/0001_init.sql"), "utf8");

  it("prevents duplicate servers, votes and overlapping check buckets with unique constraints", () => {
    expect(sql).toMatch(/constraint servers_ip_port_unique unique \(ip, port\)/);
    expect(sql).toMatch(
      /constraint server_checks_server_bucket_unique unique \(server_id, bucket_at\)/,
    );
    expect(sql).toMatch(
      /constraint votes_server_voter_day_unique unique \(server_id, voter_hash, day\)/,
    );
    expect(sql).toMatch(/primary key \(server_id, day\)/);
  });

  it("updates server updated_at in the database on every edit", () => {
    expect(sql).toMatch(/new\.updated_at = now\(\);/);
    expect(sql).toMatch(
      /create trigger servers_set_updated_at\s+before update on public\.servers\s+for each row execute function public\.set_updated_at\(\)/,
    );
  });

  it("cascades server history deletion", () => {
    expect(sql).toMatch(
      /server_id uuid not null references public\.servers \(id\) on delete cascade/,
    );
  });
});
