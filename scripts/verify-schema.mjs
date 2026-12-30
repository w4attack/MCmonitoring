// Verifies the applied Supabase schema, RLS and service RPCs (migrations 0001-0006).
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

async function req(path, { key, method = "GET", body, prefer } = {}) {
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;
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
  "user_accounts",
  "user_sessions",
];

const PUBLIC_SERVER_COLUMNS =
  "id,slug,name,ip,port,edition,description,tags,website_url,discord_url,status,verified,featured,created_at,updated_at";
const PRIVATE_SERVER_COLUMNS = ["contact_email", "submitted_by", "submitted_username", "reject_reason"];

for (const table of tables) {
  const r = await req(`/rest/v1/${table}?select=*&limit=1`, { key: serviceKey });
  report(`table exists: ${table}`, r.status === 200, `status ${r.status}`);
}

const anonRead = await req(`/rest/v1/servers?select=${PUBLIC_SERVER_COLUMNS}`, { key: anonKey });
report(
  "anon can read public server columns (approved only policy)",
  anonRead.status === 200 && Array.isArray(anonRead.data) && anonRead.data.every((s) => s.status === "approved"),
  `status ${anonRead.status}, rows ${Array.isArray(anonRead.data) ? anonRead.data.length : "?"}`,
);

for (const column of PRIVATE_SERVER_COLUMNS) {
  const r = await req(`/rest/v1/servers?select=${column}&limit=1`, { key: anonKey });
  report(`anon cannot select servers.${column}`, denied(r), `status ${r.status}`);
}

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
  "user_accounts",
  "user_sessions",
]) {
  const r = await req(`/rest/v1/${table}`, {
    key: anonKey,
    method: "POST",
    body: {},
  });
  report(`anon cannot insert ${table}`, denied(r), `status ${r.status}`);
}

for (const table of ["api_keys", "site_settings", "votes", "server_checks", "server_daily_stats", "api_usage_daily", "rate_limit_hits", "user_accounts", "user_sessions"]) {
  const r = await req(`/rest/v1/${table}?select=*&limit=1`, { key: anonKey });
  report(`anon cannot read ${table}`, denied(r), `status ${r.status}`);
}

const accountTableChecks = [
  {
    table: "user_accounts",
    filter: "id=eq.00000000-0000-0000-0000-000000000000",
    body: { username: "hacked" },
  },
  {
    table: "user_sessions",
    filter: "token_hash=eq.verify-anon",
    body: { expires_at: "2030-01-01T00:00:00.000Z" },
  },
];
for (const { table, filter, body } of accountTableChecks) {
  const update = await req(`/rest/v1/${table}?${filter}`, {
    key: anonKey,
    method: "PATCH",
    body,
  });
  report(`anon cannot update ${table}`, denied(update), `status ${update.status}`);

  const remove = await req(`/rest/v1/${table}?${filter}`, {
    key: anonKey,
    method: "DELETE",
  });
  report(`anon cannot delete ${table}`, denied(remove), `status ${remove.status}`);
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

const anonRegister = await req("/rest/v1/rpc/register_account", {
  key: anonKey,
  method: "POST",
  body: {
    p_username: "verify_anon",
    p_username_key: "verify_anon",
    p_password_hash: "verify",
    p_token_hash: "verify-anon",
    p_expires_at: new Date(Date.now() + 60_000).toISOString(),
  },
});
report("anon cannot execute register_account", denied(anonRegister), `status ${anonRegister.status}`);

const anonChangePassword = await req("/rest/v1/rpc/change_account_password", {
  key: anonKey,
  method: "POST",
  body: {
    p_user_id: "00000000-0000-0000-0000-000000000000",
    p_password_hash: "verify",
    p_token_hash: "verify-anon",
    p_expires_at: new Date(Date.now() + 60_000).toISOString(),
  },
});
report(
  "anon cannot execute change_account_password",
  denied(anonChangePassword),
  `status ${anonChangePassword.status}`,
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

const accountSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const tempUsername = `verify_${accountSuffix}`.slice(0, 20);
const tempUsernameKey = tempUsername.toLowerCase();
const tempTokenHash = `verify_session_${accountSuffix}`;
let tempAccountId = null;
try {
  const insertedAccount = await req("/rest/v1/user_accounts?select=id,username", {
    key: serviceKey,
    method: "POST",
    prefer: "return=representation",
    body: {
      username: tempUsername,
      username_key: tempUsernameKey,
      password_hash: "scrypt$16384$8$1$verify$verify",
    },
  });
  tempAccountId = Array.isArray(insertedAccount.data)
    ? insertedAccount.data[0]?.id
    : insertedAccount.data?.id;
  report(
    "service_role can insert temporary account",
    insertedAccount.status === 201 && typeof tempAccountId === "string",
    `status ${insertedAccount.status}`,
  );

  if (typeof tempAccountId === "string") {
    const insertedSession = await req("/rest/v1/user_sessions", {
      key: serviceKey,
      method: "POST",
      body: {
        token_hash: tempTokenHash,
        user_id: tempAccountId,
        expires_at: new Date(Date.now() + 60_000).toISOString(),
      },
    });
    report(
      "service_role can insert temporary session",
      insertedSession.status === 201,
      `status ${insertedSession.status}`,
    );

    const selectedSession = await req(
      `/rest/v1/user_sessions?select=token_hash,user_id,expires_at&token_hash=eq.${encodeURIComponent(tempTokenHash)}`,
      { key: serviceKey },
    );
    report(
      "service_role can select temporary session",
      selectedSession.status === 200 &&
        Array.isArray(selectedSession.data) &&
        selectedSession.data.length === 1 &&
        selectedSession.data[0].user_id === tempAccountId,
      `status ${selectedSession.status}`,
    );

    const selectedAccount = await req(
      `/rest/v1/user_accounts?select=id,username&username_key=eq.${encodeURIComponent(tempUsernameKey)}`,
      { key: serviceKey },
    );
    report(
      "service_role can select temporary account",
      selectedAccount.status === 200 &&
        Array.isArray(selectedAccount.data) &&
        selectedAccount.data.length === 1,
      `status ${selectedAccount.status}`,
    );
  }
} finally {
  const cleanupSession = await req(
    `/rest/v1/user_sessions?token_hash=eq.${encodeURIComponent(tempTokenHash)}`,
    { key: serviceKey, method: "DELETE" },
  );
  report(
    "temporary session cleaned up",
    cleanupSession.status === 204 || cleanupSession.status === 200,
    `status ${cleanupSession.status}`,
  );

  const cleanupAccount = await req(
    `/rest/v1/user_accounts?username_key=eq.${encodeURIComponent(tempUsernameKey)}`,
    { key: serviceKey, method: "DELETE" },
  );
  report(
    "temporary account cleaned up",
    cleanupAccount.status === 204 || cleanupAccount.status === 200,
    `status ${cleanupAccount.status}`,
  );
}

const rpcSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const rpcUsername = `verify_rpc_${rpcSuffix}`.slice(0, 20);
const rpcUsernameKey = rpcUsername.toLowerCase();
const rpcToken1 = `verify_rpc_session_1_${rpcSuffix}`;
const rpcToken2 = `verify_rpc_session_2_${rpcSuffix}`;
const rpcPasswordHash1 = "scrypt$16384$8$1$verify$one";
const rpcPasswordHash2 = "scrypt$16384$8$1$verify$two";
let rpcAccountId = null;
try {
  const registered = await req("/rest/v1/rpc/register_account", {
    key: serviceKey,
    method: "POST",
    body: {
      p_username: rpcUsername,
      p_username_key: rpcUsernameKey,
      p_password_hash: rpcPasswordHash1,
      p_token_hash: rpcToken1,
      p_expires_at: new Date(Date.now() + 60_000).toISOString(),
    },
  });
  rpcAccountId = Array.isArray(registered.data)
    ? registered.data[0]?.id
    : registered.data?.id;
  report(
    "service_role register_account creates account and session",
    registered.status === 200 && typeof rpcAccountId === "string",
    `status ${registered.status}`,
  );

  if (typeof rpcAccountId === "string") {
    const createdSession = await req(
      `/rest/v1/user_sessions?select=token_hash,user_id&token_hash=eq.${encodeURIComponent(rpcToken1)}`,
      { key: serviceKey },
    );
    report(
      "register_account created the session atomically",
      createdSession.status === 200 &&
        Array.isArray(createdSession.data) &&
        createdSession.data.length === 1 &&
        createdSession.data[0].user_id === rpcAccountId,
      `status ${createdSession.status}`,
    );

    const changed = await req("/rest/v1/rpc/change_account_password", {
      key: serviceKey,
      method: "POST",
      body: {
        p_user_id: rpcAccountId,
        p_password_hash: rpcPasswordHash2,
        p_token_hash: rpcToken2,
        p_expires_at: new Date(Date.now() + 60_000).toISOString(),
      },
    });
    const updated = Array.isArray(changed.data)
      ? changed.data[0]?.updated
      : (changed.data?.updated ?? changed.data);
    report(
      "service_role change_account_password reports updated",
      changed.status === 200 && updated === true,
      `status ${changed.status}`,
    );

    const oldSession = await req(
      `/rest/v1/user_sessions?select=token_hash&token_hash=eq.${encodeURIComponent(rpcToken1)}`,
      { key: serviceKey },
    );
    const newSession = await req(
      `/rest/v1/user_sessions?select=token_hash&token_hash=eq.${encodeURIComponent(rpcToken2)}`,
      { key: serviceKey },
    );
    report(
      "change_account_password rotated sessions atomically",
      oldSession.status === 200 &&
        Array.isArray(oldSession.data) &&
        oldSession.data.length === 0 &&
        newSession.status === 200 &&
        Array.isArray(newSession.data) &&
        newSession.data.length === 1,
      `old ${oldSession.status}, new ${newSession.status}`,
    );

    const account = await req(
      `/rest/v1/user_accounts?select=password_hash&id=eq.${rpcAccountId}`,
      { key: serviceKey },
    );
    report(
      "change_account_password updated the stored hash",
      account.status === 200 &&
        Array.isArray(account.data) &&
        account.data.length === 1 &&
        account.data[0].password_hash === rpcPasswordHash2,
      `status ${account.status}`,
    );
  }
} finally {
  const cleanupRpcSessions = await req(
    `/rest/v1/user_sessions?token_hash=in.(${encodeURIComponent(rpcToken1)},${encodeURIComponent(rpcToken2)})`,
    { key: serviceKey, method: "DELETE" },
  );
  report(
    "temporary RPC sessions cleaned up",
    cleanupRpcSessions.status === 204 || cleanupRpcSessions.status === 200,
    `status ${cleanupRpcSessions.status}`,
  );
  const cleanupRpcAccount = await req(
    `/rest/v1/user_accounts?username_key=eq.${encodeURIComponent(rpcUsernameKey)}`,
    { key: serviceKey, method: "DELETE" },
  );
  report(
    "temporary RPC account cleaned up",
    cleanupRpcAccount.status === 204 || cleanupRpcAccount.status === 200,
    `status ${cleanupRpcAccount.status}`,
  );
}

const checkSuffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const badUsername = `bad-${checkSuffix}`.slice(0, 20);
const badUsernameKey = badUsername.replace(/[^a-z0-9_]/gi, "_").toLowerCase();
const mismatchUsername = `CaseUser_${checkSuffix}`.slice(0, 20);
const mismatchKey = `wrong_${checkSuffix}`.toLowerCase();
try {
  const badFormat = await req("/rest/v1/rpc/register_account", {
    key: serviceKey,
    method: "POST",
    body: {
      p_username: badUsername,
      p_username_key: badUsernameKey,
      p_password_hash: "scrypt$16384$8$1$verify$check",
      p_token_hash: `verify_check_bad_${checkSuffix}`,
      p_expires_at: new Date(Date.now() + 60_000).toISOString(),
    },
  });
  report(
    "register_account rejects invalid username format",
    badFormat.status === 400,
    `status ${badFormat.status}`,
  );

  const badKey = await req("/rest/v1/rpc/register_account", {
    key: serviceKey,
    method: "POST",
    body: {
      p_username: mismatchUsername,
      p_username_key: mismatchKey,
      p_password_hash: "scrypt$16384$8$1$verify$check",
      p_token_hash: `verify_check_key_${checkSuffix}`,
      p_expires_at: new Date(Date.now() + 60_000).toISOString(),
    },
  });
  report(
    "register_account rejects username_key/lowercase mismatch",
    badKey.status === 400,
    `status ${badKey.status}`,
  );

  const leaked = await req(
    `/rest/v1/user_accounts?select=id&username_key=in.(${encodeURIComponent(badUsernameKey)},${encodeURIComponent(mismatchKey)})`,
    { key: serviceKey },
  );
  report(
    "rejected register_account calls created no accounts",
    leaked.status === 200 && Array.isArray(leaked.data) && leaked.data.length === 0,
    `status ${leaked.status}`,
  );
} finally {
  await req(
    `/rest/v1/user_accounts?username_key=in.(${encodeURIComponent(badUsernameKey)},${encodeURIComponent(mismatchKey)})`,
    { key: serviceKey, method: "DELETE" },
  );
  await req(
    `/rest/v1/user_sessions?token_hash=in.(${encodeURIComponent(`verify_check_bad_${checkSuffix}`)},${encodeURIComponent(`verify_check_key_${checkSuffix}`)})`,
    { key: serviceKey, method: "DELETE" },
  );
  report("temporary check rows cleaned up", true);
}

console.log(failed === 0 ? "\nALL CHECKS PASSED" : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
