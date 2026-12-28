// Verifies the Supabase schema and RLS after applying supabase/migrations/0001_init.sql.
// Usage: node scripts/verify-schema.mjs
// Reads NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY from .env
// Never prints secret values.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const text = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  const map = {};
  for (const line of text.split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return map;
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error("Missing Supabase env vars in .env");
  process.exit(1);
}

let failed = 0;

function report(name, ok, detail) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " (" + detail + ")" : ""}`);
  if (!ok) failed += 1;
}

async function req(path, { key, method = "GET", body } = {}) {
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${url}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const tables = [
  "servers",
  "server_checks",
  "server_daily_stats",
  "votes",
  "api_keys",
  "api_usage_daily",
  "site_settings",
];

for (const table of tables) {
  const r = await req(`/rest/v1/${table}?select=*&limit=1`, { key: serviceKey });
  report(`table exists: ${table}`, r.status === 200, `status ${r.status}`);
}

const anonRead = await req("/rest/v1/servers?select=id,status", { key: anonKey });
report(
  "anon can read servers (approved only policy)",
  anonRead.status === 200 && Array.isArray(anonRead.data) && anonRead.data.every((s) => s.status === "approved"),
  `status ${anonRead.status}, rows ${Array.isArray(anonRead.data) ? anonRead.data.length : "?"}`,
);

const anonInsertServer = await req("/rest/v1/servers", {
  key: anonKey,
  method: "POST",
  body: {},
});
report(
  "anon cannot insert servers",
  anonInsertServer.status === 401 || anonInsertServer.status === 403,
  `status ${anonInsertServer.status}`,
);

for (const table of ["api_keys", "site_settings", "votes"]) {
  const r = await req(`/rest/v1/${table}`, {
    key: anonKey,
    method: "POST",
    body: {},
  });
  report(
    `anon cannot insert ${table}`,
    r.status === 401 || r.status === 403,
    `status ${r.status}`,
  );
}

const sets = await req("/rest/v1/site_settings?key=eq.display_metrics&select=key,value", {
  key: serviceKey,
});
const hasSettings = sets.status === 200 && Array.isArray(sets.data) && sets.data.length === 1;
report(
  "service_role can read seeded display_metrics",
  hasSettings && sets.data[0].value?.uptime === true,
  `status ${sets.status}`,
);

console.log(failed === 0 ? "\nALL CHECKS PASSED" : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
