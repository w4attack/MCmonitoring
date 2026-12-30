# plan.md: Development plan
> HOW and in WHAT ORDER. Derived from `spec.md`. One task at a time. Size > M must be split.
> Status legend: [ ] todo | [~] in progress | [x] done | [!] blocked

## Conventions
- Task ID: `T-001`... | Size: S (<30 min) / M (<2 h) / L (split it!)
- "Parallel-safe": yes = touches independent files/modules (can go to a sub-agent / worktree)
- Every task ends with: full test suite green + `plan.md`/`progress.md` updated + commit `type(T-XXX): ...`

## M0: Project setup (always first)
- [x] **T-001** Initialize Git repo in project folder, `.gitignore`, `.env.example`, folder structure
  - Size: S | Parallel-safe: no | Refs: n/a
  - Done when: `git log` shows initial commit; tree is clean; `.env.example` lists secret names from spec §6 (no values).
- [x] **T-002** Scaffold Next.js (App Router) + TypeScript + Tailwind; set up Vitest with a trivial passing test; document commands in `agents.md` and `README.md`
  - Size: M | Parallel-safe: no | Depends on: T-001
  - Tests to write first: `hello` unit test passes; `npm run build` succeeds.
  - Done when: `npm test` green, `npm run dev` starts, commands documented.
- [x] **T-003** README skeleton with requirements/setup/run/test/env/structure; add `skills/` (design-ui, ui-testing, deploy) and index in `agents.md`
  - Size: S | Parallel-safe: yes | Depends on: T-002

> Milestone gate M0: tag `stable-M0`, report, approval (modes A/B).

## M1: Core logic and data layer
- [x] **T-010** Supabase schema migration: tables `servers`, `server_checks`, `server_daily_stats`, `votes`, `api_keys`, `api_usage_daily`, `site_settings` + indexes + RLS policies; document setup steps in README
  - Refs: spec §5 | Size: M | Parallel-safe: no | Depends on: T-002
  - Tests to write first: schema SQL applied locally/remotely; RLS smoke check via scripts (or SQL assertions).
  - Done when: migration applies cleanly; RLS blocks anonymous writes on `api_keys`/`site_settings`; admin email path works.
- [x] **T-011** Validation module (zod): server form, IP/port normalization, edition defaults, API params, slug generation
  - Refs: FR-3, FR-8 | Size: M | Parallel-safe: yes | Depends on: T-002
  - Tests to write first: AC-3.1, AC-3.4 (normalization), AC-8.5, slug collision, invalid IPs/ports, tag count limits.
- [x] **T-012** Minecraft Java status ping: packet encode/decode + timeout handling (network isolated), unit tests with fixtures
  - Refs: FR-6 | Size: M | Parallel-safe: yes | Depends on: T-002
  - Tests to write first: AC-6.1, AC-6.3 (timeout/refused), malformed response, varint edge cases.
- [x] **T-013** Minecraft Bedrock (RakNet) unconnected ping: encode/decode + timeout, unit tests with fixtures
  - Refs: FR-6 | Size: M | Parallel-safe: yes | Depends on: T-002
  - Tests to write first: AC-6.2, AC-6.3, malformed packet, MOTD split.
- [x] **T-014** Stats aggregation: day/week/month buckets, uptime %, average/peak players, rounding
  - Refs: FR-7 | Size: M | Parallel-safe: yes | Depends on: T-002
  - Tests to write first: AC-7.1–AC-7.4, empty/single/all-offline cases.
- [x] **T-015** Check runner service: fetch approved servers (batched, concurrency limit), run ping by edition, store checks, upsert daily stats, delete checks >30 days
  - Refs: FR-6 | Size: M | Parallel-safe: no | Depends on: T-010, T-012, T-013, T-014
  - Tests to write first: AC-6.3, AC-6.4, AC-6.6, dedupe per 5-min bucket, partial failures.
- [x] **T-016** Protected cron endpoint `POST /api/cron/check` (validates `CRON_SECRET`, calls runner) + GitHub Actions workflow every 5 minutes
  - Refs: FR-6 | Size: S | Parallel-safe: no | Depends on: T-015
  - Tests to write first: AC-6.5 (401 without/wrong secret, 200 with secret), workflow YAML sanity.

> Milestone gate M1: tag `stable-M1`, full suite, report, approval.

## M2: Public website
- [x] **T-020** Design system basics: Tailwind theme tokens (palette FR-11), layout header/footer, buttons, badges, cards, inputs, focus states
  - Refs: FR-11 | Size: M | Parallel-safe: no | Depends on: T-002
  - Done when: style guide page or component preview exists; mobile/desktop no horizontal scroll.
- [x] **T-021** Catalog page `/`: server cards, search, filters (edition, tag, online only), sort (newest/players/uptime), pagination, empty state
  - Refs: FR-1 | Size: M | Parallel-safe: no | Depends on: T-010, T-011, T-014, T-020
  - Tests to write first: AC-1.1–AC-1.6 (query logic + component states).
- [x] **T-022** Server page `/server/{slug}`: info, copy IP, status badge, vote button, 404 handling, "waiting for first check"
  - Refs: FR-2 | Size: M | Parallel-safe: no | Depends on: T-021
  - Tests to write first: AC-2.1, AC-2.3–AC-2.5; test vote API main cases.
- [x] **T-023** Graphs on server page: day/week/month switch, uptime/avg/peak charts, "нет данных" state, respect `display_metrics` settings
  - Refs: FR-2, FR-5 | Size: M | Parallel-safe: yes | Depends on: T-022
  - Tests to write first: AC-2.2, AC-7.x data mapping.
- [x] **T-024** Voting API + persistence: POST `/api/votes`, hash voter IP, unique per server/day, rate limit
  - Refs: FR-2 | Size: M | Parallel-safe: yes | Depends on: T-010
  - Tests to write first: AC-2.5, same-day duplicate rejected, concurrency (unique constraint).
- [x] **T-025** Add-server form `/add` + POST handler: validation messages, pending save, duplicate check, rate limit 3/hour, success state
  - Refs: FR-3 | Size: M | Parallel-safe: no | Depends on: T-010, T-011, T-020
  - Tests to write first: AC-3.1–AC-3.5.
- [x] **T-026** SEO basics: metadata + Open Graph for server pages, `sitemap.xml` (approved servers), `robots.txt`, custom 404/error pages
  - Refs: FR-10 | Size: S | Parallel-safe: yes | Depends on: T-022
  - Tests to write first: AC-10.1.

> Milestone gate M2: tag `stable-M2`, full suite, visual check, report, approval.

## M3: Admin, public API, docs
- [x] **T-030** Admin auth: Supabase email/password login page, session handling, admin allowlist, route protection, logout
  - Refs: FR-4 | Size: M | Parallel-safe: no | Depends on: T-010
  - Tests to write first: AC-4.1–AC-4.4 (auth guard helpers, middleware redirect behavior).
- [x] **T-031** Admin servers: list with status filter, pending count, approve/reject with reason, edit, delete (with confirm), featured/verified flags
  - Refs: FR-5 | Size: M | Parallel-safe: no | Depends on: T-030
  - Tests to write first: AC-5.1–AC-5.3, AC-5.6, duplicate IP edit, delete cascade.
- [x] **T-032** Admin settings: display toggles (uptime, avg players, peak, player count, last check) stored in `site_settings`; public pages respect them
  - Refs: FR-5 | Size: S | Parallel-safe: yes | Depends on: T-031
  - Tests to write first: AC-5.4.
- [x] **T-033** Public API v1: `GET /api/v1/servers`, `GET /api/v1/servers/{slug}` with `X-API-Key`, pagination, errors, CORS, per-key rate limit
  - Refs: FR-8 | Size: M | Parallel-safe: no | Depends on: T-010, T-014
  - Tests to write first: AC-8.1–AC-8.6, key hashing verified in DB.
- [x] **T-034** API keys + usage stats in admin: create (show once), revoke, daily request counters, admin list
  - Refs: FR-5, FR-8 | Size: M | Parallel-safe: no | Depends on: T-033
  - Tests to write first: AC-5.5, AC-8.4.
- [x] **T-035** API docs page `/api-docs` with endpoints, auth, examples, limits, note about future monetization
  - Refs: FR-9 | Size: S | Parallel-safe: yes | Depends on: T-033
  - Tests to write first: AC-9.1.

> Milestone gate M3: tag `stable-M3`, full suite, visual check, report, approval.

## M-final: Polish, deploy, release
- [x] **T-900** Edge-case sweep from `spec.md` §9 (tests for each)
- [x] **T-910** Visual run on mobile (~390×844) + desktop viewports: scenarios S-1..S-4 (visitor paths), screenshots, console errors fixed
- [x] **T-920** Security pass: secrets scan, `.env.example` only names, input validation, RLS, dependency review, no debug leftovers
- [x] **T-930** Independent review (new chat, `prompts/REVIEWER.md`); findings F1–F7, missing tests and owner questions Q1–Q3 recorded
- [x] **T-931** Fix review findings: Java ping absolute deadline/response caps, strict port validation, Bedrock source/IPv6, nested landmarks, logout tests, cron `maxDuration` (F1, F2, F4, F6, Q3)
- [x] **T-932** Durable Postgres rate limiting + atomic daily stats RPC (`0003` migration), live schema/RPC verification (F3, F5, Q2)
  - Done when: `consume_rate_limit` and `refresh_server_daily_stats` are service-role only, RLS denies anon, full suite/lint/typecheck/build green, live prod smoke passes and temporary rows are cleaned up.
- [x] **T-940** Deploy: GitHub repo + push, Supabase project setup, Vercel project + env vars, GitHub Actions cron secrets, verify live check + API
- [x] **T-950** Final README + handover note, tag `v1.0.0`

> Final gate: full suite, live URL works, report, tag `v1.0.0`.

## Post-release enhancements
- [x] **T-960** Visual design refresh: Minecraft observatory / blueprint-and-pixel direction across public + admin UI using the existing palette tokens, CSS-only motifs, and no new dependencies; catalog summary helper + tests; mobile/desktop browser QA
  - Done when: full suite/lint/typecheck/build green, screenshots reviewed at 390+360 and 1440, no overflow/console/page errors, temporary QA data cleaned up.
- [x] **T-970** User accounts + submission attribution: optional username/password accounts (scrypt hashes, hashed 30-day session tokens), `/register` `/login` `/account`, header login state, submission attribution (`submitted_by`/`submitted_username`), admin `submission_contact_mode` setting (`optional`/`hidden`/`required`) with gear link, admin attribution display; migration `0004_user_accounts.sql` applied live
  - Done when: full suite/lint/typecheck/build green, live migration/RLS `verify-schema.mjs` passes, desktop 1440×900 + mobile 390×844 + 360px browser QA passes with temporary rows cleaned, deployed and production smoke-checked.

## Parallel work map
| Group | Tasks | Touch (files/modules) | Conflicts with |
|---|---|---|---|
| G1 (M1) | T-011, T-012, T-013, T-014 | `src/lib/validation/*`, `src/lib/minecraft/*`, `src/lib/stats/*` | none (independent modules) |
| G2 (M2) | T-023, T-024, T-026 | server page charts, `src/app/api/votes/*`, SEO files | T-022 must be done first for UI ones |
