// Verifies the applied Supabase schema, RLS and service RPCs (migrations 0001-0003).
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

function denied(result) {
  return result.status === 401 || result.status === 403;
}

const tables = [
  "servers",
  "server_checks",
  "server_daily_stats",
  "votes",
  "api_keys",
  "api_usage_daily",
  "site_settings",
  "rate_limit_hits",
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
  denied(anonInsertServer),
  `status ${anonInsertServer.status}`,
);

for (const table of [
  "server_checks",
  "server_daily_stats",
  "api_usage_daily",
  "api_keys",
  "site_settings",
  "votes",
  "rate_limit_hits",
]) {
  const r = await req(`/rest/v1/${table}`, {
    key: anonKey,
    method: "POST",
    body: {},
  });
  report(`anon cannot insert ${table}`, denied(r), `status ${r.status}`);
}

for (const table of ["api_keys", "site_settings", "votes", "server_checks", "server_daily_stats", "api_usage_daily", "rate_limit_hits"]) {
  const r = await req(`/rest/v1/${table}?select=*&limit=1`, { key: anonKey });
  report(`anon cannot read ${table}`, denied(r), `status ${r.status}`);
}

const anonUpdate = await req("/rest/v1/servers?id=eq.00000000-0000-0000-0000-000000000000", {
  key: anonKey,
  method: "PATCH",
  body: { name: "hacked" },
});
report("anon cannot update servers", denied(anonUpdate), `status ${anonUpdate.status}`);

const anonDelete = await req("/rest/v1/servers?id=eq.00000000-0000-0000-0000-000000000000", {
  key: anonKey,
  method: "DELETE",
});
report("anon cannot delete servers", denied(anonDelete), `status ${anonDelete.status}`);

const anonRpc = await req("/rest/v1/rpc/increment_api_usage", {
  key: anonKey,
  method: "POST",
  body: {
    p_key_id: "00000000-0000-0000-0000-000000000000",
    p_day: "2026-01-01",
  },
});
report(
  "anon cannot execute increment_api_usage",
  denied(anonRpc),
  `status ${anonRpc.status}`,
);

const anonRateLimit = await req("/rest/v1/rpc/consume_rate_limit", {
  key: anonKey,
  method: "POST",
  body: { p_key: "verify-anon", p_limit: 1, p_window_seconds: 60 },
});
report(
  "anon cannot execute consume_rate_limit",
  denied(anonRateLimit),
  `status ${anonRateLimit.status}`,
);

const anonRefreshStats = await req("/rest/v1/rpc/refresh_server_daily_stats", {
  key: anonKey,
  method: "POST",
  body: {
    p_server_id: "00000000-0000-0000-0000-000000000000",
    p_day: "2026-01-01",
  },
});
report(
  "anon cannot execute refresh_server_daily_stats",
  denied(anonRefreshStats),
  `status ${anonRefreshStats.status}`,
);

const rateLimitKey = `verify-rate-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
try {
  const firstRate = await req("/rest/v1/rpc/consume_rate_limit", {
    key: serviceKey,
    method: "POST",
    body: { p_key: rateLimitKey, p_limit: 1, p_window_seconds: 60 },
  });
  const secondRate = await req("/rest/v1/rpc/consume_rate_limit", {
    key: serviceKey,
    method: "POST",
    body: { p_key: rateLimitKey, p_limit: 1, p_window_seconds: 60 },
  });
  const firstRow = Array.isArray(firstRate.data) ? firstRate.data[0] : firstRate.data;
  const secondRow = Array.isArray(secondRate.data) ? secondRate.data[0] : secondRate.data;
  report(
    "service_role consume_rate_limit allows first request and blocks second",
    firstRate.status === 200 &&
      firstRow?.allowed === true &&
      secondRate.status === 200 &&
      secondRow?.allowed === false,
    `status ${firstRate.status}/${secondRate.status}`,
  );

  const refresh = await req("/rest/v1/rpc/refresh_server_daily_stats", {
    key: serviceKey,
    method: "POST",
    body: {
      p_server_id: "00000000-0000-0000-0000-000000000000",
      p_day: "2026-01-01",
    },
  });
  report(
    "service_role can execute refresh_server_daily_stats",
    refresh.status === 200 || refresh.status === 204,
    `status ${refresh.status}`,
  );
} finally {
  const cleanupRate = await req(
    `/rest/v1/rate_limit_hits?key=eq.${encodeURIComponent(rateLimitKey)}`,
    { key: serviceKey, method: "DELETE" },
  );
  report(
    "temporary rate limit rows cleaned up",
    cleanupRate.status === 200 || cleanupRate.status === 204,
    `status ${cleanupRate.status}`,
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

const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const approvedSlug = `verify-rls-approved-${suffix}`;
const pendingSlug = `verify-rls-pending-${suffix}`;
const tempServers = [
  {
    slug: approvedSlug,
    name: "RLS Verify Approved",
    ip: `rls-${suffix}-a.invalid`,
    port: 25565,
    edition: "java",
    description: "Temporary row for the RLS verification script.",
    tags: [],
    contact_email: "rls-verify@example.invalid",
    status: "approved",
  },
  {
    slug: pendingSlug,
    name: "RLS Verify Pending",
    ip: `rls-${suffix}-p.invalid`,
    port: 19132,
    edition: "bedrock",
    description: "Temporary row for the RLS verification script.",
    tags: [],
    contact_email: "rls-verify@example.invalid",
    status: "pending",
  },
];

let insertedAny = false;
try {
  for (const server of tempServers) {
    const inserted = await req("/rest/v1/servers", {
      key: serviceKey,
      method: "POST",
      body: server,
    });
    if (inserted.status !== 201) {
      report(`service_role can insert temporary ${server.status} server`, false, `status ${inserted.status}`);
    } else {
      insertedAny = true;
    }
  }

  if (insertedAny) {
    const query = `/rest/v1/servers?select=slug,status&slug=in.(${approvedSlug},${pendingSlug})`;
    const policyRead = await req(query, { key: anonKey });
    const rows = Array.isArray(policyRead.data) ? policyRead.data : [];
    const approvedVisible = rows.some((row) => row.slug === approvedSlug && row.status === "approved");
    const pendingHidden = !rows.some((row) => row.slug === pendingSlug);
    report(
      "anon sees approved temp server but not pending temp server",
      policyRead.status === 200 && approvedVisible && pendingHidden,
      `status ${policyRead.status}, rows ${rows.map((row) => row.status).join(",") || "none"}`,
    );
  }
} finally {
  const cleanup = await req(`/rest/v1/servers?slug=in.(${approvedSlug},${pendingSlug})`, {
    key: serviceKey,
    method: "DELETE",
  });
  report("temporary RLS rows cleaned up", cleanup.status === 204 || cleanup.status === 200, `status ${cleanup.status}`);
}

console.log(failed === 0 ? "\nALL CHECKS PASSED" : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
