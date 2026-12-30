# decisions.md: Decision log
> Every non-trivial decision (stack, library, data format, behavior, spec change). Newest at the bottom. Never delete; supersede.

## D-001 Project folder
- Date: 2026-12-28 | Decided by: Owner | Approved by Owner: yes
- Context: Where the new project lives.
- Options: 1) new folder 2) existing folder `C:\Users\msale\Desktop\MCmonitoring` (contains only the VIBECODE kit)
- Decision: use `C:\Users\msale\Desktop\MCmonitoring` as project root; create a dedicated `.git` inside it.
- Reason: Owner's choice; kit stays as reference and is ignored by git.
- Consequences: home-folder `.git` is left untouched. Revisit: never.

## D-002 Autonomy mode and language
- Date: 2026-12-28 | Decided by: Owner | Approved by Owner: yes
- Context: How the agent works and communicates.
- Decision: mode B (approve after each milestone); Russian UI/explanations, English code/commits/technical docs; simple explanation level.
- Reason: Owner settings from Phase 0.
- Status: active

## D-003 Tech stack
- Date: 2026-12-28 | Decided by: Owner (accepted agent recommendation) | Approved by Owner: yes
- Context: Need public site + admin + API + scheduled checks, hosted free on GitHub/Vercel.
- Options: 1) Next.js + TypeScript + Tailwind + Supabase + Vercel + GitHub Actions (one codebase; free tiers; popular) 2) static site on GitHub Pages (no server/API/admin) 3) other
- Decision: option 1.
- Reason: covers site, admin, API, DB and scheduled checks in one stack; Owner wants GitHub hosting.
- Consequences: Supabase project and Vercel account needed (Owner action at deploy). Revisit if free-tier limits are hit.
- Status: active

## D-004 Data source: server status ping
- Date: 2026-12-28 | Decided by: Owner | Approved by Owner: yes
- Context: How to get online/players without installing plugins on servers.
- Options: 1) Minecraft status ping (Java TCP + Bedrock UDP) 2) stats plugin on each server 3) manual input
- Decision: option 1, both Java and Bedrock editions.
- Reason: no changes needed on monitored servers; works for other people's servers.
- Status: active

## D-005 Polling interval and retention
- Date: 2026-12-28 | Decided by: Owner (accepted recommendation) | Approved by Owner: yes
- Context: How often to check servers and how long to keep data.
- Options: 1) every 5 min, raw history 30 days, daily aggregates kept 2) other intervals
- Decision: option 1.
- Reason: good graph resolution (day/week/month) with manageable data size.
- Status: active

## D-006 Scheduler: GitHub Actions cron
- Date: 2026-12-28 | Decided by: agent (approved by Owner: yes, as part of stack)
- Context: Need a free scheduler every 5 minutes; Vercel Hobby cron is not frequent enough.
- Options: 1) GitHub Actions scheduled workflow calling protected `/api/cron/check` 2) Vercel Cron (paid for every-5-min on Hobby) 3) Supabase pg_cron + Edge Function
- Decision: option 1 (GitHub Actions, every 5 min, sends `CRON_SECRET`).
- Reason: free, same GitHub account, simple; endpoint can be triggered manually too.
- Consequences: GitHub Actions schedules may be delayed a few minutes under load; acceptable. Revisit at deploy (T-940).
- Status: active

## D-007 Admin authentication
- Date: 2026-12-28 | Decided by: Owner (accepted recommendation) | Approved by Owner: yes
- Context: How the single admin logs in.
- Options: 1) Supabase Auth email + password, allowlist of admin email 2) shared password in env
- Decision: option 1, one admin.
- Reason: standard secure auth, no custom password storage.
- Status: active

## D-008 API monetization deferred
- Date: 2026-12-28 | Decided by: Owner (accepted recommendation) | Approved by Owner: yes
- Context: Launcher API should eventually share revenue per show.
- Options: 1) v1: free API keys + daily request statistics; payments later 2) implement billing now
- Decision: option 1; schema stores per-key daily request counts.
- Reason: payments/contracts add complexity and cost; validate demand first.
- Status: active

## D-009 Server submission flow
- Date: 2026-12-28 | Decided by: Owner | Approved by Owner: yes
- Context: How servers enter the catalog.
- Options: 1) admin only 2) public request form + admin moderation 3) both
- Decision: option 3 — admin can add directly and owners can submit via form; all public submissions need moderation.
- Status: active

## D-010 API CORS policy
- Date: 2026-12-28 | Decided by: agent (pending Owner review at approval) | Approved by Owner: no
- Context: Launchers (desktop apps) call the API from outside browser.
- Options: 1) allow GET cross-origin (`Access-Control-Allow-Origin: *`) since auth is via API key header, never cookies 2) no CORS, server-side only
- Decision: option 1 — allow CORS for GET; keys are the only auth, no cookies.
- Consequences: key can be embedded in launchers (expected); rate limits protect the API. Revisit at approval.
- Status: active

## D-011 UI palette
- Date: 2026-12-28 | Decided by: Owner (accepted "Grass & Diamond") | Approved by Owner: yes
- Context: Visual identity of the site.
- Decision: dark theme, bg `#0B1020`, surface `#121A2E`, border `#22304A`, accent `#22C55E`, secondary `#38BDF8`, text `#E6EDF7`/`#94A3B8`, offline `#EF4444`, warning `#F59E0B`, gold `#FACC15`.
- Status: active

## D-012 Future plans recorded (not in v1)
- Date: 2026-12-28 | Decided by: Owner | Approved by Owner: yes
- Context: Owner's long-term ideas.
- Decision: log in spec §10 / `notes.md`, do not implement now: mirror system with revenue share, monitoring CS/Rust/Terraria and other games, possibly one combined multi-game site, API payouts per show.
- Status: active

## D-013 Pinned dependency versions (M0)
- Date: 2026-12-28 | Decided by: agent (approved by Owner: yes as part of plan)
- Context: Need working, pinned versions compatible with each other (Next 16, React 19, Tailwind 4, Vitest 5).
- Decision: next 16.5.3, react/react-dom 19.3.1, typescript 5.9.3 (eslint-config-next requires <6.1), tailwindcss/@tailwindcss/postcss 4.3.5, vitest 5.1.2, eslint 10.17.0 (superseded by D-015), eslint-config-next 16.5.3, @types/* latest; exact versions pinned in `package.json`.
- Reason: verified `npm run build`, lint, typecheck and `npm test` pass; TypeScript 7 not used because eslint-config-next peer range is <6.1.
- Status: active (eslint version superseded by D-015)

## D-014 API CORS approved
- Date: 2026-12-28 | Decided by: Owner | Approved by Owner: yes
- Context: D-010 was pending Owner review at plan approval.
- Decision: Owner approved spec and plan, including CORS `*` for GET API with API-key auth.
- Status: active (confirms D-010)

## D-015 M1 dependencies and ESLint version
- Date: 2026-12-28 | Decided by: agent (approved by Owner: yes as part of plan)
- Context: M1 needs zod for validation and @supabase/supabase-js for server-side DB access; ESLint 10 caused peer warnings with eslint-plugin-* (max ^9).
- Decision: add `zod@4.6.7`, `@supabase/supabase-js@2.121.0` (exact); pin `eslint@9.39.5` instead of 10.17.0.
- Reason: clean install, no peer conflicts; versions are in spec stack.
- Status: active

## D-016 Supabase legacy API keys
- Date: 2026-12-28 | Decided by: agent | Approved by Owner: yes (Owner supplied keys)
- Context: New `sb_secret_...` key returned 401 on REST/Auth admin; legacy JWT `anon` + `service_role` keys work.
- Decision: use Supabase legacy anon + service_role keys in `.env` (names unchanged: `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). Discard/revoke the earlier exposed sb_secret key.
- Status: active

## D-017 Applying migrations
- Date: 2026-12-28 | Decided by: agent | Approved by Owner: yes (Owner said "сам сделай")
- Context: Agent has Supabase MCP OAuth session; no SQL Editor copy-paste needed.
- Decision: apply migrations via Supabase MCP `apply_migration`; verify with `scripts/verify-schema.mjs` (REST using anon/service keys).
- Status: active

## D-018 Monitoring runner and cron workflow
- Date: 2026-12-28 | Decided by: agent (within approved plan)
- Context: FR-6 needs 5-min checks, idempotent re-runs, daily stats refresh, 30-day raw retention.
- Decision: GitHub Actions cron calls `POST /api/cron/check` with `Authorization: Bearer CRON_SECRET` (repo secrets `SITE_URL`, `CRON_SECRET`); runner pings approved servers with concurrency 10 and 5 s timeout, upserts checks by `(server_id, bucket_at)` floored to 5 min, rebuilds `server_daily_stats` from stored checks for affected UTC days, deletes `server_checks.checked_at < now - 30 days`.
- Status: active

## D-019 Vote hash secret and T-022 scope
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (non-blocking review at M2 gate)
- Context: Voting needed by AC-2.5 for T-022; no dedicated vote secret existed in `.env`.
- Decision: voter hash = HMAC-SHA256(`${ip}|${utcDay}`) with `VOTE_HASH_SECRET`, falling back to `SUPABASE_SERVICE_ROLE_KEY` if unset; duplicate protection via DB unique `(server_id, voter_hash, day)` -> HTTP 409 `already_voted`. Optional `VOTE_HASH_SECRET` documented in `.env.example`. Functional voting API built in T-022; T-024 remains for rate limiting, concurrency/edge hardening and extra tests. `/server/[slug]/loading.tsx` intentionally absent (streaming boundary made `notFound()` return HTTP 200); revisit only with a 404-preserving approach.
- Status: active (T-023/T-024 implemented the remaining hardening; see D-021)

## D-020 Charts library and stats data flow (T-023)
- Date: 2026-12-28 | Decided by: agent (within approved plan; spec allows lightweight React chart library) | Approved by Owner: no (dependency notice in T-023 report)
- Context: AC-2.2/AC-7.x need day/week/month graphs and server-side aggregated JSON.
- Options: 1) custom SVG charts (no dependency) 2) Recharts 3.11.3 (React 19 compatible, maintained) 3) other chart library.
- Decision: use `recharts@3.11.3` pinned exact (added `react-is` peer automatically). Day stats aggregate raw `server_checks` last 24h into 24 hourly UTC buckets; week/month aggregate `server_daily_stats` into 7/30 daily UTC buckets. Server page renders initial day stats server-side; client period switch fetches `GET /api/servers/{slug}/stats?period=day|week|month` returning `{ period, buckets, summary }` JSON, with loading/error/no-data states. `display_metrics` from `site_settings` is read on the server page (defaults all true) to hide charts/summary, player count and last-check time.
- Consequences: period summary avg players for week/month is weighted by daily online-check counts from 1-decimal daily averages (tiny rounding difference vs raw mean); no raw checks exposed client-side. Revisit if a lighter bundle or exact raw-based week/month summary is needed.
- Status: active

## D-021 Voting rate limit and hardening (T-024)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M2 gate)
- Context: FR-2 and §8 require server-side rate limits; the voting endpoint is public and runs on serverless infrastructure.
- Options: 1) in-memory sliding-window limiter per instance (no schema change) 2) DB-backed distributed limiter (new migration/table).
- Decision: shared pure `createMemoryRateLimiter(policy)` in `src/lib/rate-limit/limiter.ts` using a sliding window. Votes allow 10 requests/min per client IP, checked before JSON parsing; excess returns HTTP 429 `{ error: "Слишком много запросов. Попробуйте немного позже.", code: "rate_limited" }` with `Retry-After` seconds. Duplicate same-day votes stay protected globally by the DB unique constraint (repository maps code `23505` to duplicate; concurrent requests tested). No new migration. T-025 will reuse the limiter with a 3/hour per-IP policy for submissions.
- Consequences: in-memory limits are best-effort per serverless instance (reset on cold start; separate buckets per instance), while the unique vote constraint remains durable and global. Move to a shared store if abuse appears.
- Status: active

## D-022 Server submission endpoint and validation details (T-025)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M2 gate)
- Context: FR-3 / AC-3.1–3.5 need a public submission form and safe persistence as `pending`.
- Decision: form at `/add` posts JSON to `POST /api/submissions`. Validation reuses `parseServerForm` from `src/lib/validation/server-schema.ts`; whitespace-only port is now treated as missing so edition defaults apply (Java 25565 / Bedrock 19132). Validation failures return HTTP 400 `{ error: "Проверьте правильность заполнения формы", errors: { field: "Русское сообщение" } }` and nothing is saved. Success returns HTTP 201 `{ ok: true }` after inserting `status: "pending"`. Duplicate IP+port is rejected by a pre-check and by the DB unique constraint `servers_ip_port_unique` -> HTTP 409 `{ error: "Сервер с таким IP и портом уже добавлен.", code: "duplicate_server" }`. Slug uses `slugify(name)`, then `-2..-20` if taken, with random hex suffix + retry if an insert races on `servers_slug_key`. Rate limit reuses the D-021 in-memory limiter with 3 requests/hour per IP, checked before body parsing -> HTTP 429 `{ error: "Слишком много заявок. Попробуйте позже.", code: "rate_limited" }` + `Retry-After`. Client shows field errors under inputs, preserves values, shows success card with catalog link and reset button.
- Consequences: pending submissions are invisible in the catalog because all public queries filter `status = "approved"`; moderation UI arrives in T-031. In-memory rate limit keeps the D-021 best-effort serverless caveat. Shared IP extraction helper moved to `src/lib/http/client-ip.ts` (re-exported from voting).
- Status: active

## D-023 SEO metadata, sitemap, robots and error handling (T-026)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M2 gate)
- Context: FR-10 / AC-10.1 require unique server metadata and Open Graph tags, approved-only sitemap, robots.txt, favicon, and custom 404/error pages.
- Decision: centralize SEO helpers in `src/lib/seo/*`. `getSiteUrl` reads `NEXT_PUBLIC_SITE_URL`, accepts only http/https, strips trailing slashes and falls back to `http://localhost:3000`. Root layout sets `metadataBase` plus default Open Graph/Twitter metadata; catalog has its own title/description. Server page wraps `loadData` in React `cache`, shared by `generateMetadata` and the page. `buildServerMetadata` builds a unique title `{name} — Minecraft {Java|Bedrock} сервер`, a whitespace-normalized description capped at 160 chars, canonical URL, Open Graph (`website`, `ru_RU`, site name `MCmonitoring`) and Twitter `summary`; missing/unavailable servers get `noindex` metadata while the page keeps HTTP 404. `/sitemap.xml` is dynamic and lists `/`, `/add` and approved `/server/{slug}` entries only (paginated repository query, optional `updated_at`); DB failure logs and falls back to static entries. `/robots.txt` is dynamic: allows `/`, disallows `/admin` and `/api/`, includes `Host` and absolute `Sitemap`. Add `src/app/icon.svg` (MC mark) and client `src/app/error.tsx` (Russian message, retry button, catalog link). Existing `not-found.tsx` remains the 404 UI.
- Consequences: `NEXT_PUBLIC_SITE_URL` must be set to the production domain at deploy (T-940), otherwise canonical/OG/sitemap/robots fall back to localhost. React `cache` avoids duplicate DB work per request but is request-scoped. Sitemap/robots are rendered on demand, so newly approved servers appear without rebuilding. Top-level unknown-route 404 keeps the default `MCmonitoring` title; pending/unknown server slugs get `Сервер не найден — MCmonitoring`. Tests live in `src/lib/seo/seo.test.ts`.
- Status: active

## D-024 Admin authentication (T-030)
- Date: 2026-12-28 | Decided by: agent (within approved plan, D-007) | Approved by Owner: no (M3 gate)
- Context: FR-4 / AC-4.1–4.4 require a single-admin login via Supabase Auth, allowlist enforcement, protected `/admin/*` routes and logout without adding a session library.
- Options: 1) direct Supabase Auth REST calls with a custom HttpOnly cookie 2) add `@supabase/ssr` and cookie-based Supabase sessions.
- Decision: option 1 with no new dependency. `src/lib/auth/supabase-rest.ts` calls Supabase `/auth/v1/token?grant_type=password`, `/auth/v1/user` and `/auth/v1/logout?scope=local` using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `ADMIN_EMAIL` is the single normalized (trim + lowercase) allowlist entry; missing/empty allowlist denies admin access. `POST /api/admin/auth/login` validates JSON with zod (400 + field errors), maps Supabase failures to Russian messages and statuses 401/403/429/503, revokes the session of authenticated non-admin users, and sets cookie `mc_admin_session` (access token only; `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`, `maxAge` from token expiry with a 60 s minimum). No refresh token is stored. `POST /api/admin/auth/logout` revokes the token and clears the cookie. `src/proxy.ts` (Next 16 proxy convention replacing deprecated `middleware.ts`) matches `/admin` and `/admin/:path*`, redirects requests without the cookie to `/admin/login`, and allows `/admin/login`. The protected layout and page call `requireAdminPage()` (`React.cache` per request), which validates the token through Supabase `/auth/v1/user`; invalid/expired -> `/admin/login?reason=expired`, valid non-admin -> `reason=forbidden`, service failure -> `reason=unavailable` with Russian notices. `/admin` starts as a dashboard placeholder for T-031/T-032/T-034; `/admin/login` and `/admin/*` are `noindex, nofollow`.
- Consequences: admin sessions last only as long as the Supabase access token (~1 hour) and require re-login after expiry; no silent refresh. Only one admin email is supported in v1 (matches D-007); changing `ADMIN_EMAIL` immediately changes access on the next request. The proxy only checks cookie presence; real verification happens server-side in the protected layout and future admin actions must also call the auth guard. Tests live in `src/lib/auth/auth.test.ts` and `src/proxy.test.ts`.
- Status: active

## D-025 Admin servers and moderation (T-031)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M3 gate)
- Context: FR-5 / AC-5.1–AC-5.3 and AC-5.6 require admin server listing with status filters and pending count, approve/reject with reason, editing, confirmed deletion and featured/verified flags, with changes visible publicly immediately.
- Decision: server domain logic, validation, repository and HTTP handlers live in `src/lib/admin-servers/*`; pages are `/admin/servers` and `/admin/servers/[id]`; admin APIs are `PATCH/DELETE /api/admin/servers/[id]`, `POST /api/admin/servers/[id]/moderation` and `PATCH /api/admin/servers/[id]/flags`. Every handler calls `getAdminApiAuth()` before parsing or DB access (401/403/503), returns 404 for malformed IDs or missing servers, and maps repository outcomes to responses. Updates reuse `parseServerForm` plus required boolean `featured`/`verified`; duplicate IP+port returns 409 `{error, code:"duplicate_server"}`; reject requires a trimmed 1–300 character reason, approve clears `reject_reason`, rejecting an already rejected server returns 409 `already_rejected`. Delete relies on existing DB cascades after an explicit inline confirmation; there is no soft delete. Listing defaults to all statuses, page size 20, tab counts from exact queries, and rejected cards/editor show the stored reason. Client actions show Russian inline notices, disable the active card while busy, optimistically update flag checkboxes with rollback on failure, and call `router.refresh()` after success. The dashboard loads counts and links to moderation/all servers.
- Consequences: public catalog/server pages reflect moderation immediately because their queries are dynamic and filter `status = 'approved'`; DB unique constraints remain authoritative for duplicate IP+port. Deleting a server also removes its checks, daily stats and votes via cascade. Admin list currently has fixed page size 20 and no search/sort, which is enough for v1 and can be extended later. Tests live in `src/lib/admin-servers/*.test.ts` and `src/lib/auth/auth.test.ts`.
- Status: active

## D-026 Admin display settings (T-032)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M3 gate)
- Context: FR-5 / AC-5.4 require an admin settings page that toggles uptime, average players, peak players, player count and last check time, persists them in `site_settings`, and applies them to public pages.
- Decision: keep the existing `display_metrics` row and `DisplayMetrics` shape (`uptime`, `avgPlayers`, `peakPlayers`, `playersCount`, `lastCheck`). `src/lib/settings/*` now contains shared labels/options, strict all-five-boolean input validation (`parseDisplayMetricsInput`, Russian field errors), `saveDisplayMetrics` upsert keyed by `display_metrics`, and `handleUpdateDisplaySettings`. The protected endpoint is `PUT /api/admin/settings` using `getAdminApiAuth()` before body parsing (401/403/503), malformed JSON 400 `{error:"Некорректный запрос"}`, invalid fields 400 with `errors`, save failure 500, and success 200 `{ok:true, metrics}`. The admin UI is `/admin/settings` with `DisplaySettingsForm` and links from the nav and dashboard settings card. The catalog loads display metrics alongside cards and passes them to `ServerCard`, which hides player count, uptime 24h and average online according to their toggles; peak players and last check time are already respected on the server page via its existing display metrics flow (charts hide when all chart flags are off). If the catalog's settings read fails, it logs and falls back to all metrics visible rather than taking down the catalog.
- Consequences: public pages are dynamic and reflect saved toggles immediately after reload; no new dependency or migration is required because the seeded `site_settings` row already exists. The admin settings API replaces the whole five-field object; partial payloads are rejected. Catalog sort by players/uptime still uses the underlying data even when those values are hidden. Tests live in `src/lib/settings/*.test.ts`.
- Status: active

## D-027 Public API v1 authentication, CORS, limits and usage (T-033)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M3 gate)
- Context: FR-8 / AC-8.1–8.6 require public read endpoints authenticated with `X-API-Key`, pagination, day/week/month details, per-key rate limiting, daily usage counters, hashed key storage and CORS for third-party launchers/websites.
- Decision: API keys are stored only as SHA-256 hex hashes (`src/lib/api-keys/hash.ts`); the API looks up `api_keys` by `key_hash` and accepts only rows with `revoked_at is null`. Missing/blank header returns 401 `{error:"Требуется API-ключ в заголовке X-API-Key."}`; unknown/revoked key returns 401 `{error:"Недействительный API-ключ."}`. `GET /api/v1/servers` returns approved servers only with fields `id, slug, name, ip, port, edition, status, playersOnline, playersMax, tags, uptime24h, avgPlayers24h`, ordered featured first then newest then id. Pagination defaults to `limit=50`, allows `limit` 1–100 and `offset >= 0`, rejects invalid values with 400 `{error, errors:{limit?,offset?}}` after authentication and before DB access. `GET /api/v1/servers/{slug}` returns an approved server with `description`, `websiteUrl`, `discordUrl`, `verified`, `featured`, `createdAt`, current status/players, `lastCheck` and `stats` for `day`, `week` and `month`; pending/unknown slugs return 404 `{error:"Сервер не найден."}`. `OPTIONS` returns 204 preflight; every response includes `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, OPTIONS`, `Access-Control-Allow-Headers: X-API-Key` and `Cache-Control: no-store`, with no cookies. Rate limiting reuses the D-021 memory limiter with 300 requests/hour per key (`api-key:<key id>`), checked after key auth and before parameter/data handling; excess returns 429 `{error:"Превышен лимит запросов. Попробуйте позже.", code:"rate_limited"}` plus `Retry-After`. Only successful 200 responses increment `api_usage_daily` for the UTC day via the new atomic SQL function `increment_api_usage(p_key_id uuid, p_day date)` (`supabase/migrations/0002_api_usage_increment.sql`, applied remotely as `api_usage_increment`; `security definer`, executable only by `service_role`, upsert `requests + 1`). Errors 400/401/404/429/5xx do not count. Internal failures log only a scope and message and return generic Russian 500.
- Consequences: API rate limits are best-effort per serverless instance (same caveat as D-021: separate buckets and reset on cold start), while daily usage totals are durable and atomic in Postgres. Raw API keys are never stored or returned by these endpoints; key creation UI (T-034) must show the raw key once and store only prefix/hash. Detail endpoint exposes stats independently of public `display_metrics` toggles. Supabase timestamps keep their timezone offset form (e.g. `+00:00`). Tests live in `src/lib/api-keys/hash.test.ts` and `src/lib/api-v1/{params,handlers,repository}.test.ts`.
- Status: active

## D-028 Admin API key management and usage display (T-034)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M3 gate)
- Context: FR-5 / FR-8 and AC-5.5 / AC-8.4 require creating API keys with a one-time raw key display, revoking keys, listing keys in admin, and showing daily request counters.
- Decision: `generateApiKey()` (`src/lib/api-keys/generate.ts`) creates `mcm_` + 32 random bytes encoded as base64url (43 chars), sets `keyPrefix` to the first 8 characters and `keyHash` to SHA-256 hex. The raw key is returned only in the create response, held only in `ApiKeysManager` component state for the current page view, and never written to storage or persisted; a reload hides it and it cannot be recovered. Domain/validation/repository/handlers live in `src/lib/admin-api-keys/*`: label is trimmed and must be 1–100 chars (zod Russian errors); IDs must be UUIDs; `list()` loads keys ordered by `created_at desc` plus all usage rows ordered by `day desc`, summing per-key totals; `create()` inserts only label/prefix/hash; `revoke()` checks existence and updates conditionally with `revoked_at is null`, returning `ok | not_found | already_revoked`. `POST /api/admin/api-keys` authenticates with `getAdminApiAuth()` before parsing/DB (401/403/503), malformed JSON returns 400 `{error:"Некорректный запрос"}`, invalid label returns 400 `{error:"Проверьте правильность заполнения формы", errors:{label}}`, success returns 201 `{ok:true, key, rawKey}`, failure returns 500 Russian. `POST /api/admin/api-keys/[id]/revoke` authenticates first, malformed/unknown ID returns 404 `{error:"API-ключ не найден."}`, already revoked returns 409 `{error:"API-ключ уже отозван.", code:"already_revoked"}`, success returns 200 `{ok:true, revokedAt}`, failure returns 500 Russian. The protected admin page `/admin/api-keys` (dynamic, `noindex` inherited) loads keys server-side and renders `ApiKeysManager`: create form with field error, one-time raw key alert with copy button and warning, key cards with label/prefix/status badge/UTC created and revoked timestamps/total requests/daily UTC rows, inline revoke confirmation with cancel, Russian success/error notices, and `router.refresh()` after successful mutations. Admin nav and dashboard card now link to `/admin/api-keys`.
- Consequences: no new dependency or migration; existing `api_keys` and `api_usage_daily` tables plus T-033 usage function are reused. Keys are revoked rather than deleted, preserving usage history; a lost raw key cannot be recovered, so the admin must create a new key and revoke the old one. The admin list has no pagination and aggregates usage in application code, acceptable for the expected small number of keys in v1. Local component state is updated optimistically on create/revoke while reloads read persisted DB values. Tests live in `src/lib/api-keys/generate.test.ts` and `src/lib/admin-api-keys/*.test.ts`; total suite is 344 tests.
- Status: active

## D-029 Public API documentation page content and request-origin examples (T-035)
- Date: 2026-12-28 | Decided by: agent (within approved plan) | Approved by Owner: no (M3 gate)
- Context: FR-9 / AC-9.1 require a public `/api-docs` page describing the v1 endpoints, `X-API-Key` auth, request/response examples, limits, errors and a note about future monetization.
- Decision: docs content is centralized in `src/lib/api-docs/content.ts` with `buildApiDocs(siteUrl)` and `resolveDocsSiteUrl({host, proto, fallback})`. The page runs dynamically, derives the displayed base URL, curl and JS fetch examples from the request `Host` and `X-Forwarded-Proto` headers (localhost/loopback defaults to `http`, otherwise `https`; invalid host falls back to `NEXT_PUBLIC_SITE_URL`), and shows canonical metadata from `NEXT_PUBLIC_SITE_URL`. Content includes quick start, auth notes and key-creation steps, both endpoints with query/response field tables, parseable list/detail 200 JSON examples, six error examples (400, two 401s, 404, 429, 500), pagination (`limit` 50 default / 1–100, `offset` 0 default), rate limit 300/hour with `Retry-After`, CORS/preflight/cache headers, admin link `/admin/api-keys`, and the note «Цены и выплаты пока недоступны…» explaining free v1 and future paid plans/payouts. The page is public, responsive (contents nav becomes mobile chips; tables/code blocks scroll inside containers), token-only styling, and links from the public header/footer have prefetch restored.
- Consequences: docs examples automatically match the actual origin in local/preview/production instead of showing a stale `localhost:3000`; production canonical still depends on `NEXT_PUBLIC_SITE_URL` (D-023). The monetization note is informational only and does not introduce billing or payouts. No new dependency or migration. Tests live in `src/lib/api-docs/content.test.ts` (7 tests); total suite is 351 tests. Live smoke verified examples against actual API responses and error payloads.
- Status: active

## D-030 Security pass: headers, JSON body cap, constant-time secret, validation and RLS verification (T-920)
- Date: 2026-12-29 | Decided by: agent (within approved plan) | Approved by Owner: no (M-final gate)
- Context: T-920 requires a secrets scan, `.env.example` names only, server-side input validation, RLS verification, dependency review and no debug leftovers before independent review/deploy.
- Decision: audit confirmed `.env.example` contains names only, Git tracked files/history contain only `.env.example` among env files and no secret patterns, no debug leftovers/TODO/FIXME or dangerous HTML/eval usage, and `npm audit` reports 0 vulnerabilities (only major `eslint` 10 / `typescript` 7 upgrades exist; not applied). Add `src/lib/security/headers.ts` and `next.config.ts` global headers: `poweredByHeader: false`, CSP (`default-src 'self'`, production `script-src 'self' 'unsafe-inline'`, dev adds `'unsafe-eval'`; dev adds `ws:`/`wss:` to `connect-src`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`. Add `src/lib/http/read-json.ts` (`MAX_JSON_BODY_BYTES = 64 * 1024`): reject declared `Content-Length` above limit early, stream-read up to the cap otherwise, cancel the reader when exceeded, return 413 `{error:"Слишком большой запрос"}` or 400 `{error:"Некорректный запрос"}`; wire it into admin login, submissions, votes, admin servers/flags, admin API keys and admin settings while keeping auth/rate-limit checks before body parsing. Add `src/lib/security/secrets.ts` constant-time `safeEqualString` (SHA-256 digests + `timingSafeEqual`) for the cron Bearer comparison. Harden `server-schema.ts`: IPv6 validated with `new URL('http://[host]/')`, contact email max 254 chars, optional website/Discord URLs max 1000 chars. Expand `scripts/verify-schema.mjs` to check anon read/write denial across sensitive tables, anon update/delete denial, anon RPC denial, service-role seeded settings/read, and temporary approved/pending rows proving the approved-only public policy, with cleanup in `finally`.
- Consequences: 17 new tests in 5 files cover headers/config, secret comparison, JSON cap/errors, validation limits and migration RLS contracts; suite is 385 tests (46 files), lint/typecheck/build green. Live `verify-schema.mjs` passed 27 checks and cleaned temporary rows; production browser regression passed 172 checks / 22 screenshots with CSP enabled and no CSP/console/page errors. Residual risks accepted for v1: client IP/rate limits trust `X-Forwarded-For` (Vercel overwrites in production; spoofable locally/dev); submission validation still permits private/loopback addresses because existing tests/contract allow them and admin moderation is the control (revisit if SSRF hardening is requested); admin login throttling is delegated to Supabase Auth per spec; app-side memory rate limits remain best-effort per serverless instance (D-021, D-027). No new dependency or migration.
- Status: active

## D-031 Independent review fixes: ping, validation, landmarks, cron duration and policy answers (T-930/T-931)
- Date: 2026-12-29 | Decided by: agent with Owner go-ahead («подтверждаю. запускай все что надо») | Approved by Owner: yes
- Context: T-930 independent review (new chat) verified the existing checks and reported F1–F7, missing tests, and Q1–Q3. Its report is the source for these fixes.
- Decision:
  - F1: Java status ping gets an absolute deadline (`timeoutMs`) in addition to the idle socket timeout; status packet length is capped at 64 KiB (`MAX_STATUS_PACKET_BYTES`), aggregate response buffer at 64 KiB + 5 bytes; tests cover slow-drip bytes and oversized declared packets.
  - F2: `port` preprocessing accepts only finite numbers or trimmed `/^\d+$/` strings; booleans, arrays, objects and strings like `12abc` are rejected with Russian field errors.
  - F4: Bedrock uses `udp6` for IPv6 literals, connects the UDP socket to the resolved target, and accepts pongs only from the connected remote address/port; tests cover socket type and spoofed source.
  - F6: only root `layout.tsx` renders `<main>`; server page branches, not-found and error pages use neutral `<div>` wrappers (tested).
  - Missing test: admin logout route tests cover token revocation, cookie clearing (`Max-Age=0`, `HttpOnly`, `Path=/`, `SameSite=lax`) and the no-token path.
  - Q1/F7: keep the current unique `(ip, port)` policy — rejected servers remain blocked from duplicate resubmission; admin can edit/approve or delete the row if a new submission is needed. No resubmission feature is added in v1.
  - Q3: set `export const maxDuration = 60` on `src/app/api/cron/check/route.ts` to match the workflow `curl --max-time 55`; deploy must confirm the Vercel plan allows 60 s.
  - Q2: met with the durable Postgres limiter in D-032 rather than re-approving the in-memory deviation.
- Consequences: `bedrockSocketType`/IPv6 and source verification are covered by tests; no new dependency. Rejected-server UX remains as documented until a future feature is requested. `maxDuration` is a Vercel route config and is asserted in `cron.test.ts`.
- Status: active

## D-032 Durable rate limiting and atomic daily stats RPC (T-932)
- Date: 2026-12-29 | Decided by: agent with Owner go-ahead | Approved by Owner: yes
- Context: T-930 F3 noted per-instance memory limits and F5 noted the daily-stats read/upsert race under overlapping cron runs; spec §5 requires server-side rate limits.
- Decision: migration `supabase/migrations/0003_rate_limit_and_daily_stats_rpc.sql` (applied remotely as `rate_limit_and_daily_stats_rpc`) adds service-role-only `rate_limit_hits` (RLS enabled, revokes public/anon/authenticated, grants service_role) and `consume_rate_limit(p_key text, p_limit integer, p_window_seconds integer)` returning `(allowed, remaining, retry_after_seconds)`; it uses an advisory transaction lock, deletes expired hits for the key plus hits older than 24 h globally, counts active hits, and inserts only allowed hits. `src/lib/rate-limit/durable.ts` calls the RPC with scope prefixes (`api:`, `vote:`, `submission:`), maps results, and falls back to a per-instance memory limiter on missing env/test/RPC errors (errors logged). API v1, votes and submissions use `createDurableRateLimiter` by default. The same migration adds `refresh_server_daily_stats(p_server_id uuid, p_day date)` (security definer, `search_path = public`, service-role only) which recomputes all checks for a UTC day in one SQL statement with an advisory lock and upserts `server_daily_stats` only when checks exist; runner calls optional repository `refreshDailyStats` per affected `(server, day)` and keeps the legacy path for in-memory test repositories.
- Consequences: rate limits are shared across Vercel instances and survive cold starts while Postgres is available; DB outages degrade to logged best-effort memory limits. `rate_limit_hits` stores only scope-prefixed client IP/API-key identifiers and hit timestamps (no request bodies or secrets) and is pruned by the RPC. Stats parity was verified live (3 checks / 2 online / avg 7.5 / peak 10) and `verify-schema.mjs` now has 35 checks including deny checks and cleanup. 403 tests/48 files pass; no new dependency.
- Status: active

## D-033 Production deployment details (T-940)
- Date: 2026-12-29 | Decided by: agent (within approved plan) | Approved by Owner: no (M-final gate)
- Context: T-940 requires GitHub repository/push, Supabase project setup, Vercel project + env vars, GitHub Actions cron secrets, and live verification of cron + API.
- Decision: public GitHub repository `https://github.com/w4attack/MCmonitoring` (`main` + `stable-M0..M3` pushed); Vercel project `mcmonitoring-app` deployed from the local checkout with Vercel CLI 65.16 because `vercel git connect` fails until a GitHub Login Connection is added to the Vercel account; production alias `https://mcmonitoring-gamma.vercel.app`; production/preview/development env vars include `NEXT_PUBLIC_SITE_URL=https://mcmonitoring-gamma.vercel.app`; `.vercel/` and `.env.local` are ignored. GitHub Actions secrets `SITE_URL` and `CRON_SECRET` set; workflow_dispatch run `52572821221` succeeded.
- Consequences: live smoke passed — home/robots/sitemap/api-docs/add/admin-login 200, missing server 404, `/admin` 307 to `/admin/login`, admin bad login 401, unauthorized cron/API 401; authorized cron 200 created a temporary check and daily stat; temporary API key list/detail 200 with durable usage requests=2; `vercel inspect --json` confirmed `api/cron/check` timeout `60`; all temporary production rows/key deleted (0 remaining). Vercel Git auto-deploy remains manual until the Owner connects GitHub in Vercel; deployment-specific URLs are SSO-protected, use the production alias. No new dependency or app code change.
- Status: active

## D-034 User accounts, submission attribution and contact-email mode (T-970)
- Date: 2026-12-30 | Decided by: agent (within Owner-approved design/plan) | Approved by Owner: yes (design and plan approved in chat; R3)
- Context: post-release enhancement requested by Owner: optional username/password accounts so submissions can be attributed, `/account` placeholder email block, admin contact-email mode setting and gear link. Spec: `docs/superpowers/specs/2026-12-30-user-accounts-design.md`; plan: `docs/superpowers/plans/2026-12-30-user-accounts.md`.
- Decision:
  - Own `user_accounts`/`user_sessions` tables (migration `0004_user_accounts.sql`, applied live as `user_accounts`) accessed only through the service-role client; RLS enabled; `anon`/`authenticated` have no table privileges on account tables and keep only column-level select grants on the 15 public `servers` columns (private `contact_email`, `submitted_by`, `submitted_username`, `reject_reason` excluded). `servers` gains nullable `submitted_by` (`on delete set null`) and `submitted_username`, `contact_email` becomes nullable; `site_settings.submission_contact_mode` seeded `"optional"`.
  - `src/lib/accounts/*`: Zod validation (username 3–20 `[A-Za-z0-9_]`, case-insensitive `username_key`, password 8–128), Node `scrypt` hashes (`scrypt$16384$8$1$salt$hash`), 32-byte base64url session tokens stored only as SHA-256, `mc_user_session` cookie (HttpOnly, SameSite=Lax, Secure in prod, Path=/, 30-day fixed expiry), dummy-hash timing guard on unknown usernames, durable rate limits (register 5/h/IP, login 10/15m/IP, password 5/h/user), session revocation on password change. Auth routes: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/account/password`.
  - Pages `/register`, `/login`, `/account` (guarded; R1 redirects logged-in visitors from `/login`/`/register` to `/account`; disabled «Подключить почту» card with «В разработке»), async server `SiteHeader` login state, admin attribution display «От: username/Гость» + «Почта: email/не указана» in list/detail.
  - Submission flow: `parseServerForm(input, { contactEmailMode })` (`required` default, `optional` empty→null, `hidden` strips supplied email before validation), `resolveSubmissionContactMode` (guests always `required`; logged-in load failure falls back `optional`), `SubmissionDeps.getRequestUser` default wraps cached guard (DB errors → 500, never guest fallback), `insertPending` writes attribution snapshot; admin edit uses `optional` email mode so legacy/null rows stay editable.
  - Admin setting `submission_contact_mode` with module/validation/repository/handler `PUT /api/admin/settings/submission-contact`, settings card form, independent settings page card loading (client created inside each try block), gear link `aria-label="Настройки"` pointing to `/admin/settings`; settings page renamed «Настройки сайта».
  - Accepted review minors (deferred, non-blocking): login validation does not cap password at 128 chars (fixed scrypt cost, 64 KiB body cap, generic 401); logout swallows revocation failure and returns 200 after clearing cookie; register/password change are multi-step non-transactional; contact-policy settings-load fallback is silent; `/add` uses `getCurrentUser` (DB error renders guest form while POST 500s); duplicated default limiters and leftover response-error parsers in some admin components; no page-level tests for settings-card loading or R1 (covered by browser QA); no DB CHECK on username format.
- Consequences: 561 tests / 60 files pass; lint/typecheck/build green; `node scripts/verify-schema.mjs` ran live after migration (all checks passed, temp rows cleaned; verifier fixed to request POST representation in `cf29017`). Browser QA on production build: 73 checks / 19 screenshots / 25 overflow checks at 1440×900, 390×844 and 360px passed (register, duplicate 409, login wrong/right, password change invalid/valid with old-session invalidation, R1 redirects, account placeholder, guest required email, guest/logged-in submissions in optional/hidden/required including crafted hidden malformed email stored null, admin attribution list/detail, gear link, setting persistence/restore, logout/expired/bogus cookies); temp accounts/sessions/servers/setting restored/cleaned to 0. Whole-branch review `2e5511e..5cb8602` clean (Ready to merge: Yes; 0 Critical, 0 Important). Pushed branch `feat/user-accounts`; deployed to production with Vercel CLI (deployment `dpl_2fCxz7wghdxWHEDuUDuJr5vkwZxk`, alias `https://mcmonitoring-gamma.vercel.app`); production smoke passed (pages 200, anon redirects 307, admin API/bad login 401, guest validation 400, register/login/logout round-trip + post-logout `/account` 307, temp user and smoke rate-limit rows deleted). No new dependency. Production admin login was not exercised because that requires the Owner's existing admin password; local QA covered admin login/settings and production checks cover admin redirect/401 guards.
- Status: active

## D-035 T-970 hardening follow-up: atomic accounts, fail-closed settings, cleanup and merge
- Date: 2026-12-30 | Decided by: agent per Owner instruction in chat ("все твои рекомендации я принимаю") | Approved by Owner: yes
- Context: Owner accepted the recommended fixes for the T-970 deferred minors and asked to merge `feat/user-accounts` into `main`.
- Decision:
  - Atomic account writes: migration `0005_account_atomic_rpcs.sql` (applied live as `account_atomic_rpcs`) adds service-role-only security-definer RPCs `register_account(p_username, p_username_key, p_password_hash, p_token_hash, p_expires_at)` (insert account + insert session in one transaction, returns `(id, username)`) and `change_account_password(p_user_id, p_password_hash, p_token_hash, p_expires_at)` (update hash + delete all sessions + insert new session in one transaction, returns `(updated boolean)`). `AccountRepository` now exposes `createUserWithSession` and `changePasswordWithSession`; removed `createUser`, `updatePassword`, `deleteSessionsForUser`. Login still uses `createSession`.
  - Fail-closed contact mode: `resolveSubmissionContactMode` logs and rethrows when the setting cannot be loaded for a logged-in user; `POST /api/submissions` returns 503 `{error:"Не удалось проверить настройки заявки. Попробуйте позже."}` instead of silently falling back to `optional`; `/add` catches the error (already logged) and renders `required` for safety. Guests remain `required` without loading settings.
  - Login password length is capped at 128 in `parseLoginInput` before hashing/scrypt (short legacy passwords down to 1 char still accepted on login to avoid locking out existing accounts; registration/change still require 8–128).
  - Logout now returns 503 and leaves the session cookie in place when session revocation fails (logged) rather than silently returning 200 with a still-valid session row; successful/no-token logout unchanged.
  - Deduplication: removed duplicate durable limiter defaults from `lib/accounts/handlers.ts` (service defaults used); `SubmissionContactSettingsForm`, `AdminServersList`, `ApiKeysManager` and `parseSubmissionResponseError` now reuse shared `parseResponseError`.
  - Tests updated to the new contracts: RPC repository mapping/errors, service atomic failure invariants, logout 503/no cookie clear, login max 128, contact-policy throws + submission 503, migration `0005` contract test; `scripts/verify-schema.mjs` verifies anon denied on both RPCs and service-role `register_account` / `change_account_password` atomic flows with cleanup.
- Consequences: 564 tests / 61 files pass; lint/typecheck/build green; live `verify-schema.mjs` ALL CHECKS PASSED (incl. new RPC checks, temp rows cleaned); browser QA on production build re-passed 73 checks / 19 screenshots / 25 overflow checks with temp rows cleaned and `optional` restored; deployed to production (deployment `dpl_Bs7kNGWg55stQJ7EQnyACVmDpcnu`, alias `https://mcmonitoring-gamma.vercel.app`), production smoke passed (including overlong login password → 400) with temp user/rate-limit rows cleaned; branch `feat/user-accounts` merged into `main` and pushed. Remaining deferred minors (not accepted as part of this package): page-level tests for settings-card loading/R1 redirects, DB CHECK on username format, lazy expired-session cleanup. No new dependency.
- Status: active

## D-036 T-970 follow-ups: DB username checks and lazy expired-session cleanup
- Date: 2026-12-30 | Decided by: agent per Owner instruction in chat ("сделай 2 ... 3") | Approved by Owner: yes
- Context: Owner asked to close the two remaining deferred items from D-035 (DB CHECK on username format, lazy cleanup of expired sessions) and to try fixing the claude-mem observer outage.
- Decision:
  - Migration `0006_account_username_checks.sql` (applied live as `account_username_checks`) adds CHECK constraints on `user_accounts`: `username ~ '^[A-Za-z0-9_]{3,20}$'`, `username_key ~ '^[a-z0-9_]{3,20}$'`, and `username_key = lower(username)`. Existing live rows: 0 accounts, so migration cannot fail on data; application/RPC already enforce the same rules. Added migration contract test `migration-0006.test.ts`; `verify-schema.mjs` rejects invalid-format and mismatched-key `register_account` calls (400) and confirms no rows created.
  - Lazy expired-session cleanup: `AccountRepository.deleteExpiredSessions(now)` deletes `user_sessions` rows with `expires_at <= now`; `loginAccount` calls it best-effort after a successful login (errors logged, login still succeeds). In-memory test repositories and repository/service tests updated; `verify-schema` unchanged (covered by unit tests).
- Consequences: 568 tests / 62 files pass; lint/typecheck/build green; live `verify-schema.mjs` ALL CHECKS PASSED (incl. new rejection checks); browser QA on production build re-passed 73 checks / 19 screenshots / 25 overflow checks; deployed production deployment `dpl_C5sg2M4fsHSuj7qPaqHSwmxP2Hvi` (alias `https://mcmonitoring-gamma.vercel.app`); production smoke passed (register/login/logout round-trip exercises atomic RPCs + cleanup) with temp user and rate-limit rows cleaned. Merged `fix/t-970-followups` into `main` and pushed. Remaining deferred: page-level tests for settings-card loading/R1 redirects only. Separately fixed claude-mem observer locally (worker config model switched from rate-limited `gemini-3.1-flash-lite` to working `gemini-3-flash-preview` on the same local gateway; backup `settings.json.bak-before-model-fix`; worker restarted; observations stored successfully).
- Status: active
