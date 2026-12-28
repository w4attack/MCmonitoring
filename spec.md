# spec.md: Specification
> WHAT we are building. Source of truth. After approval it changes only with the Owner's explicit permission; every change is logged in `decisions.md`.

- Project name: MCmonitoring
- Version of this spec: 1.0 | Date: 2026-12-28 | Status: APPROVED

## 1. Overview
MCmonitoring is a public website that monitors Minecraft servers. Players browse a catalog, search and filter servers, open a server page with live status, IP/port, uptime and average player graphs, and vote for favorites. Server owners can submit their server for moderation and edit it via an admin. The site also exposes a public API for Minecraft launcher authors; the admin issues API keys and sees request/impression statistics. The site is in Russian, mobile-first, dark-themed, hosted on Vercel with source on GitHub.

## 2. Goals and non-goals
**Goals**
- G-1: A public catalog of Minecraft servers with live online/offline status, players online/max, and connection details.
- G-2: Server pages with history graphs (uptime, average players, peak players) for day / week / month.
- G-3: Admin panel to moderate servers, configure what is displayed, manage API keys, and see API usage stats.
- G-4: Public API v1 for launchers (list/detail of servers, status, players, IP/port) with API keys and simple show/request statistics.
- G-5: Simple, free, maintainable stack: Next.js + TypeScript + Tailwind, Supabase, Vercel, GitHub Actions.

**Non-goals (explicitly NOT in this version)**
- NG-1: Monetization / payouts to API consumers ("percent per show") — data model and admin stats only, no payments.
- NG-2: Mirror system (third-party mirrors with revenue share).
- NG-3: Monitoring other games (CS, Rust, Terraria, etc.).
- NG-4: Server plugins or agents installed on Minecraft servers.
- NG-5: Multi-language UI (Russian only; structure should allow adding English later).
- NG-6: Light theme.
- NG-7: Telegram notifications about server downtime.
- NG-8: Embeddable widgets for server owners.

## 3. Users and scenarios
- **Visitor (player):** scenario S-1: opens home page → sees server list with status and players → uses search/filters → opens a server page → sees status, IP/port with copy button, graphs, description → votes.
- **Server owner (applicant):** scenario S-2: opens "Add server" page → fills form (name, IP/port, edition, description, tags, contacts) → submits → sees "pending moderation" message.
- **Admin (Owner):** scenario S-3: logs in with email/password → sees dashboard → approves/rejects applications, edits servers, sets featured/verified, toggles displayed metrics, creates/revokes API keys, views API request statistics.
- **Launcher author:** scenario S-4: gets API key from admin → calls `GET /api/v1/servers` and `GET /api/v1/servers/{slug}` with the key → displays servers in own launcher; requests are counted per key per day.

## 4. Functional requirements

### FR-1: Server catalog (MUST)
- Description: public home page with approved servers.
- Acceptance criteria:
  - AC-1.1: Given approved servers exist, when a visitor opens `/`, then each server card shows name, online/offline badge, players `online/max`, edition (Java/Bedrock), and up to 3 tags.
  - AC-1.2: Given pending or rejected servers exist, when a visitor opens `/`, then those servers are NOT shown.
  - AC-1.3: Given the visitor types a name in search, when search is applied, then only matching approved servers are shown (case-insensitive).
  - AC-1.4: Given filters (edition, tag/genre, online only) are selected, when applied, then only matching servers are shown; filters combine with search.
  - AC-1.5: Sorting options: by players online (desc), by uptime (desc), by newest (default newest first). Pagination works (page size 24).
  - AC-1.6: Empty result shows a clear Russian empty-state message.
- Edge cases / errors: no servers at all; search with only spaces; invalid filter values ignored; pagination out of range returns empty page.

### FR-2: Server page (MUST)
- Description: public page `/server/{slug}`.
- Acceptance criteria:
  - AC-2.1: Shows name, description, status (online/offline + last check time), players online/max, edition, version, tags, copyable IP:port (`ip` for Java without port hides `:25565`), links (website/Discord if provided).
  - AC-2.2: Shows graphs for the selected period (day/week/month): uptime %, average players, peak players; period switch works.
  - AC-2.3: If the server was never checked yet, shows "waiting for first check" state instead of graphs.
  - AC-2.4: If the server is not found or not approved, returns 404 page.
  - AC-2.5: A logged-out visitor can vote once per server per day; repeat vote same day is rejected with a clear message.
- Edge cases / errors: offline server; server with 0 players; very long description/MOTD truncated in UI; missing optional fields.

### FR-3: Server submission (MUST)
- Description: public form `/add` to request adding or editing a server.
- Acceptance criteria:
  - AC-3.1: Required fields: name (2–40 chars), IP (hostname or IPv4; IPv6 optional), port (1–65535, default Java 25565 / Bedrock 19132), edition (java/bedrock), description (10–500 chars), tags (1–5 from allowed list), contact email. Optional: website URL, Discord URL.
  - AC-3.2: Server-side validation returns field-level Russian error messages; invalid input is not saved.
  - AC-3.3: Valid submission is saved with status `pending` and is not visible in catalog.
  - AC-3.4: Duplicate IP+port submission is rejected with a message.
  - AC-3.5: Rate limit: max 3 submissions per IP per hour.
- Edge cases / errors: IP with protocol prefix (`mc.example.com` OK; `http://...` rejected); trailing spaces; port as text; duplicate pending submission.

### FR-4: Admin authentication (MUST)
- Description: single admin logs in with email + password via Supabase Auth.
- Acceptance criteria:
  - AC-4.1: `/admin/login` accepts email + password; wrong credentials show a Russian error.
  - AC-4.2: Only the configured admin email (env var / DB allowlist) gets access to `/admin/*`; other authenticated users get 403 / redirect.
  - AC-4.3: `/admin/*` pages redirect to `/admin/login` when not authenticated.
  - AC-4.4: Logout ends the session.
- Edge cases / errors: session expired; direct URL access; repeated failed logins (Supabase handles throttling).

### FR-5: Admin panel (MUST)
- Acceptance criteria:
  - AC-5.1: Dashboard lists servers with status filter (pending/approved/rejected); pending count visible.
  - AC-5.2: Admin can approve, reject (with reason), edit, delete a server; changes take effect on the public site immediately.
  - AC-5.3: Admin can set `featured` and `verified` flags; featured servers appear first in the catalog when no sort is chosen.
  - AC-5.4: Admin settings page toggles what the catalog/server page shows: uptime, average players, peak players, player count, last check time; toggles persist and are respected on the public site.
  - AC-5.5: Admin can create API keys (label required), see key value once after creation, revoke a key, and see per-key daily request counts and total.
  - AC-5.6: Admin can see moderation list of rejected reasons.
- Edge cases / errors: editing IP to duplicate; deleting a server with history (confirm; cascade delete history); rejecting already-rejected server.

### FR-6: Monitoring / status checks (MUST)
- Description: scheduled job checks all approved servers every 5 minutes and stores results.
- Acceptance criteria:
  - AC-6.1: Java check performs Minecraft Server List Ping (TCP handshake) and returns online, players online/max, latency ms, version string, MOTD.
  - AC-6.2: Bedrock check performs RakNet unconnected ping (UDP) and returns online, players online/max, version string, MOTD.
  - AC-6.3: Unreachable/timed-out server is saved as offline check (timeout ≤ 5 s); job continues with other servers.
  - AC-6.4: Each check stores `server_id`, `checked_at`, `online`, `players_online`, `players_max`, `latency_ms`, `version`, `motd`.
  - AC-6.5: Checks run every 5 minutes via GitHub Actions scheduled workflow calling a protected endpoint with `CRON_SECRET`.
  - AC-6.6: Raw checks older than 30 days are deleted by the same job or a daily cleanup.
- Edge cases / errors: DNS failure; wrong port (refused); slow/hanging server; many servers (parallel with concurrency limit, per-server timeout); job re-run overlap (idempotency by time bucket).

### FR-7: Statistics and graphs (MUST)
- Acceptance criteria:
  - AC-7.1: Day period: hourly buckets for last 24 h; week: 7 daily buckets; month: 30 daily buckets.
  - AC-7.2: Uptime % = online checks / total checks in the period; if no checks, value is null and UI shows "нет данных".
  - AC-7.3: Average players = mean of `players_online` over online checks (or all checks defined in test); peak players = max `players_online`; rounding: players average to 1 decimal, uptime to 1 decimal.
  - AC-7.4: Graph data is server-side aggregated and returned as JSON; pure aggregation functions are unit-tested.
- Edge cases / errors: no data; single check; all offline (uptime 0%, avg players 0); timezone: all dates stored UTC, displayed in UTC with label (or Moscow? — see Q-1).

### FR-8: Public API v1 (MUST)
- Acceptance criteria:
  - AC-8.1: `GET /api/v1/servers` returns approved servers: `id`, `slug`, `name`, `ip`, `port`, `edition`, `status` (online/offline/unknown), `playersOnline`, `playersMax`, `tags`, `uptime24h`, `avgPlayers24h`.
  - AC-8.2: `GET /api/v1/servers/{slug}` returns server details + stats for day/week/month + last check info.
  - AC-8.3: Requests without valid `X-API-Key` header return 401 with JSON error; revoked/unknown key returns 401.
  - AC-8.4: Each successful request increments daily request counter for the key (date in UTC); keys are stored hashed (never plaintext in DB).
  - AC-8.5: API responses support `?limit` (1–100, default 50) and `?offset` (≥0), invalid params return 400 with JSON error.
  - AC-8.6: CORS: API endpoints allow cross-origin GET (for launchers) or document that only server-side calls are supported (decided in D-006).
- Edge cases / errors: rate limit per key (300 req/hour); missing/invalid key; unknown slug; revoked key; API key creation shown once.

### FR-9: API documentation page (MUST)
- Acceptance criteria:
  - AC-9.1: Public `/api-docs` page describes endpoints, auth header, response JSON examples, errors, limits, and a note that prices/payouts are not yet available.

### FR-10: Basic SEO and sharing (SHOULD)
- Acceptance criteria:
  - AC-10.1: Each server page has unique title/description, Open Graph tags; `/sitemap.xml` includes approved servers; `/robots.txt` present.

### FR-11: Visual design (MUST)
- Acceptance criteria:
  - AC-11.1: Dark palette: background `#0B1020`, surfaces `#121A2E`, border `#22304A`, primary `#22C55E`, secondary accent `#38BDF8`, text `#E6EDF7`/`#94A3B8`, offline `#EF4444`, warning `#F59E0B`, gold `#FACC15`.
  - AC-11.2: Mobile-first (usable at 360 px width); works on desktop (up to 1440+ px); no horizontal scroll.
  - AC-11.3: All user-facing UI text in Russian; keyboard focus visible; color contrast ≥ 4.5:1 for normal text.

## 5. Data and rules
- **servers:** id (uuid), slug (unique), name, ip, port, edition (`java`|`bedrock`), description, tags (text[]), website_url, discord_url, contact_email, status (`pending`|`approved`|`rejected`), reject_reason, verified (bool), featured (bool), created_at, updated_at.
- **server_checks:** id, server_id (fk, cascade), checked_at (timestamptz UTC), online (bool), players_online (int, null if offline), players_max (int, null if offline), latency_ms (int, null), version (text, null), motd (text, null). Index on (server_id, checked_at).
- **server_daily_stats:** server_id, day (date, UTC), checks_total, checks_online, avg_players, peak_players, updated_at; PK (server_id, day). Built from checks; used for week/month.
- **votes:** id, server_id (fk, cascade), voter_hash (hash of IP + daily salt), day (date UTC), created_at; unique (server_id, voter_hash, day).
- **api_keys:** id, label, key_prefix (first 8 chars for display), key_hash (unique), created_at, revoked_at, daily counters derived from **api_usage_daily** (key_id, day, requests, PK (key_id, day)).
- **site_settings:** key (text PK), value (jsonb) — e.g. `display_metrics` flags.
- **admin_users:** email (text PK) or setting env `ADMIN_EMAIL`; only allowlisted admin email can access admin.
- Rules: dates/times stored in UTC; day boundaries UTC; slugs generated from name with transliteration + random suffix on collision; IP/port normalized (lowercase hostname, trim); port defaults by edition; no money in v1; raw checks retention 30 days; daily stats retention unlimited; rate limits enforced server-side.
- Import/export: not in v1 (future: CSV import/export).

## 6. Tech stack and architecture
- Language / framework: **Next.js (App Router) + TypeScript** (why: one codebase for public site, admin, and API; easy deploy to Vercel; large community).
- Styling: **Tailwind CSS** (fast consistent dark UI, mobile-first).
- Storage: **Supabase (Postgres)** (free tier; SQL, Row Level Security, Auth for admin).
- Hosting: **Vercel** (free tier) deployed from **GitHub** repository.
- Scheduler: **GitHub Actions** cron every 5 minutes calling protected Next.js API route `/api/cron/check` with `CRON_SECRET` (free; Vercel Hobby cron is too infrequent).
- Charts: lightweight React chart library (pick during T-050; e.g. Recharts) — decision logged.
- Testing: **Vitest** for unit tests (ping parser, stats aggregation, validation); Playwright for visual checks (via browser tool when available).
- Main modules:
  - `src/app/(public)/*` — home catalog, server page, add form, API docs, SEO files.
  - `src/app/admin/*` — login, dashboard, servers, moderation, settings, API keys.
  - `src/app/api/v1/*` — public API; `src/app/api/cron/check` — protected check runner; `src/app/api/votes` — voting.
  - `src/lib/minecraft/` — Java ping + Bedrock ping (pure parsers unit-tested, network calls isolated).
  - `src/lib/stats/` — aggregation (day/week/month, uptime, average, peak).
  - `src/lib/validation/` — zod schemas for forms, API params, IP/port.
  - `src/lib/supabase/` — server/client clients; `src/lib/auth/` — admin check.
  - `supabase/migrations/` — SQL schema + RLS.
  - `.github/workflows/check-servers.yml` — cron scheduler.
- External services / APIs: Supabase, Vercel, GitHub, Minecraft servers (Java TCP / Bedrock UDP).
- Secrets needed (NAMES ONLY): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `ADMIN_EMAIL`, `NEXT_PUBLIC_SITE_URL`.

## 7. UI / UX
- Screens: `/` catalog (search, filters, sort, server cards, submit CTA); `/server/{slug}` details + stats graphs + vote + copy IP; `/add` submission form; `/api-docs`; `/admin/login`, `/admin` dashboard, `/admin/servers`, `/admin/servers/{id}`, `/admin/settings`, `/admin/api-keys`; 404/error pages.
- Devices: mobile-first (360 px baseline), desktop (max width ~1200 px).
- Look and feel: dark gamer style with Minecraft-inspired green/blue accents (palette FR-11); clear status badges; generous spacing; no visual clutter.
- Accessibility: visible focus, contrast ≥ 4.5:1, buttons/inputs with labels, reduced-motion friendly.
- Language: Russian UI; English code/comments/commits/docs.

## 8. Non-functional requirements
- Performance: home page initial load < 2 s on broadband; API p95 < 500 ms; catalog query uses indexes; pagination.
- Security: all input validated server-side; RLS enabled on tables; service role key only server-side; never commit `.env`; API keys hashed; admin routes protected; rate limits; no secrets in logs.
- Reliability: check job handles per-server failures; site works if a server is offline; graceful error states.
- Compatibility: latest Chrome/Edge/Firefox/Safari; mobile browsers.

## 9. Errors and edge cases
- Empty catalog: friendly Russian message + CTA "Добавить сервер".
- Wrong input: field-level messages; preserve form values.
- No internet / server unreachable: show last known status + "проверка недоступна" instead of crashing.
- Huge data: pagination; checks job processes in batches with concurrency limit (e.g. 10).
- Repeated actions: double vote prevented (unique constraint); duplicate submission prevented; repeated cron overlap safe (dedupe per 5-min bucket).
- Concurrent use: unique constraints; upsert daily stats; admin edits last-write-wins with updated_at.
- 404 / 500: custom Russian pages.

## 10. Out of scope / future ideas
- Mirror system with revenue share for mirror owners.
- Monitoring for CS, Rust, Terraria and other games; possible combined multi-game site.
- API monetization: payout percentage per show to launcher owners; billing, contracts, analytics.
- Telegram downtime alerts, embeddable widgets, light theme, multilingual UI, CSV import/export.

## 11. Open questions
- Q-1: Timezone for displayed graph labels — UTC or Moscow (UTC+3)? Owner: Owner, blocking: no (default: display "UTC" in v1; can change in settings).
- Q-2: Exact list of server genres/tags — proposed: Выживание, PvP, Мини-игры, Креатив, Анархия, Моды, Ролевые, Технические. (Owner confirm in approval.)
- Q-3: "Verified" badge criteria — default: admin manually marks verified after checking server IP belongs to applicant. (No blocking.)

## 12. Definition of Done (whole project)
- [ ] All MUST requirements implemented and acceptance criteria covered by passing tests
- [ ] Full test suite green; no skipped tests
- [ ] Visual check passed: mobile (~390×844) + desktop, no console errors
- [ ] Independent review done; findings fixed
- [ ] README lets a stranger install and run it
- [ ] No secrets in repository; `.env.example` present
- [ ] Deployed on Vercel + pushed to GitHub; live URL works
- [ ] Final tag `v1.0.0`

## 13. Glossary
- **Java ping:** standard Minecraft status request over TCP (Server List Ping / status protocol).
- **Bedrock ping:** RakNet unconnected ping over UDP, used by Bedrock servers.
- **Uptime:** share of successful checks in a period, %.
- **Slug:** human-readable unique part of the URL, e.g. `my-server`.
- **RLS:** Postgres Row Level Security — rules that restrict which rows a client can read/write.
- **API key:** secret string a launcher sends in `X-API-Key` to access the public API.
