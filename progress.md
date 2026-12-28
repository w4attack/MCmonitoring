# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: MCmonitoring | Phase: 3 Dev | Autonomy: B
- Current milestone: M3 (T-030, T-031 done; T-032–T-035 next) | Current task: T-032 Admin settings
- Last commit: see `git log` | Last stable tag: stable-M2
- Tests: 274 passed / 0 failed (as of 2026-12-28) + live schema/RLS check passed + live cron smoke passed (401 without secret, 200 with secret) + live vote rate-limit smoke passed (10×400 then 429 with Retry-After, other IP unaffected) + live `/add` browser submission smoke passed (201 pending, duplicate-free cleanup) + live SEO metadata/sitemap/robots/icon/404/error-boundary browser check passed + live T-030 admin auth browser check passed (login/logout/expired/forbidden/non-admin, cookie flags, mobile + desktop) + live T-031 admin servers check passed (tabs/counts, approve/reject/public 404, rejected reasons, flags + featured-first catalog order, edit/duplicate 409, delete confirm + cascade, mobile + desktop)

## Tasks
| ID | Name | Status | Commit |
|---|---|---|---|
| T-001 | Init Git, .gitignore, .env.example, folders | done | 21549a5 |
| T-002 | Next.js + TS + Tailwind + Vitest scaffold | done | see git log |
| T-003 | README skeleton + skills | done | 21549a5 |
| T-010 | Supabase schema + RLS | done | see git log |
| T-011 | Validation module (zod) | done | see git log |
| T-012 | Java ping | done | see git log |
| T-013 | Bedrock ping | done | see git log |
| T-014 | Stats aggregation | done | see git log |
| T-015 | Check runner service | done | see git log |
| T-016 | Cron endpoint + GitHub Actions | done | see git log |
| T-020 | Design system basics | done | see git log |
| T-021 | Catalog page | done | see git log |
| T-022 | Server page | done | see git log |
| T-023 | Graphs | done | see git log |
| T-024 | Voting API | done | see git log |
| T-025 | Add-server form | done | see git log |
| T-026 | SEO basics | done | see git log |
| T-030 | Admin auth | done | see git log |
| T-031 | Admin servers/moderation | done | see git log |
| T-032 | Admin settings | todo | — |
| T-033 | Public API v1 | todo | — |
| T-034 | API keys + usage stats | todo | — |
| T-035 | API docs page | todo | — |
| T-900 | Edge-case sweep | todo | — |
| T-910 | Visual run | todo | — |
| T-920 | Security pass | todo | — |
| T-930 | Independent review | todo | — |
| T-940 | Deploy (GitHub/Supabase/Vercel) | todo | — |
| T-950 | Final README + handover + v1.0.0 | todo | — |

## Next steps (max 3)
1. T-032 Admin settings: display toggles stored in `site_settings`; public pages respect them; then T-033 API, T-034 API keys, T-035 docs.
2. M3 gate after T-035: full suite, visual check, report, wait for approval, tag `stable-M3`; then M-final T-900–T-950.
3. Deploy stage (T-940): set `NEXT_PUBLIC_SITE_URL` to the production domain, add GitHub Actions secrets `SITE_URL` and `CRON_SECRET`, verify live cron + API.

## Blocked / waiting for the Owner
- Non-blocking questions in `spec.md` §11 (Q-1 timezone, Q-2 tag list, Q-3 verified badge; defaults used).
- Deploy stage (T-940): Owner accounts GitHub/Supabase/Vercel will be needed; `NEXT_PUBLIC_SITE_URL` must be the live domain in Vercel.

## Known issues
- Owner's home folder `C:\Users\msale` is itself a Git repo (no commits). Project must get its own `.git` in `C:\Users\msale\Desktop\MCmonitoring` to avoid committing unrelated files.
- Browser prefetch is disabled on links to not-yet-built routes (`/api-docs`) to avoid 404 prefetch console noise; revisit after T-035. `/add` is built and its catalog link prefetch is restored. Favicon is now provided by `src/app/icon.svg` (no `/favicon.ico` request/404 in browser checks). `/server/[slug]/loading.tsx` is intentionally absent because a streamed loading boundary caused `notFound()` to return HTTP 200; server pages return HTTP 404 directly for missing/non-approved slugs.
- SEO canonical/OG/sitemap/robots URLs come from `NEXT_PUBLIC_SITE_URL` (currently `http://localhost:3000`); deploy must set the production domain or links will point to localhost (D-023).
- Week/month period avg players uses weighted average of `server_daily_stats.avg_players` (1-decimal) by online check count; raw checks are only kept 30 days, so month summary relies on daily stats (see D-020).
- New dependency for owner review: `recharts@3.11.3` (+ `react-is` peer) for server page charts (D-020).
- Vote rate limit is in-memory per serverless instance (best-effort, resets on cold start); duplicate votes stay globally blocked by the DB unique constraint (D-021). Revisit with a shared store if abuse appears.
- Admin auth uses Supabase access token cookie only (no refresh token): admin must re-login after token expiry (~1 hour), and future admin APIs/actions must call the server-side auth guard; proxy checks cookie presence only (D-024).

## How to run (current)
- Install: `npm install` · Run: `npm run dev` · Test: `npm test` · Check: `npm run lint; npm run typecheck; npm run build`

## Handoff block (for a new chat or another model)
- Read first: `agents.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: M2 approved and tagged `stable-M2`. M3 in progress: T-030 admin auth and T-031 admin servers/moderation done (274 tests green; admin list/tabs/counts, approve/reject reasons, edit, confirmed delete, featured/verified flags, protected admin APIs, mobile/desktop visual smoke passed). Next: T-032 admin settings, then T-033–T-035 and M3 gate.
- Do NOT: commit outside project folder; edit `spec.md` without permission; print `.env` secrets; hardcode palette colors outside theme tokens.
- Watch out: kit folder `example VIBECODE kit/` is reference material, ignored by git; Windows PowerShell 5.1 (no `&&`); MCP tools may not be exposed in session — use `C:\Users\msale\AppData\Local\Temp\opencode\supa-mcp.mjs` if needed.

## Session log (newest first)
- 2026-12-28 (agent): T-031 done — admin servers/moderation per D-025: `/admin/servers` (all/pending/approved/rejected tabs with exact counts and visible pending count, page size 20), `/admin/servers/[id]` edit page, and protected APIs `PATCH/DELETE /api/admin/servers/[id]`, `POST .../moderation`, `PATCH .../flags` (auth 401/403/503 before parsing/DB, malformed/missing 404, duplicate IP+port 409, already-rejected 409; approve clears reason; reject 1–300 chars; delete relies on cascade after inline confirm). Dashboard now shows server counts and moderation links; flags optimistic with rollback. 274 tests green (49 new), lint/typecheck/build green. Production browser + live DB check (port 3013, temp admin + 5 servers cleaned up) passed: tabs/counts, unauthenticated API 401, approve => public 200/catalog visible, reject empty blocked + reason saved + public 404/catalog removed, rejected reasons listed, flags persisted + featured-first catalog order + badges, edit validation 400, duplicate IP/port 409 without changes, valid edit preserves status/reason, delete confirm keeps row until confirm then removes server + votes + checks, empty pending state; mobile 390×844 + desktop 1440×900 no overflow, no page errors/favicon; only intended local 400/409 validation console entries.
- 2026-12-28 (agent): T-030 done — admin auth per D-024: direct Supabase Auth REST (`token`, `user`, `logout`) with no new dependency; `ADMIN_EMAIL` single allowlist normalized case-insensitively; `POST /api/admin/auth/login` (zod input 400, wrong creds 401, non-admin 403 + revoke, rate-limited 429, unavailable 503; Russian messages) sets `HttpOnly`/`SameSite=Lax`/`Secure`-in-prod `mc_admin_session` cookie with access token only; `POST /api/admin/auth/logout` revokes and clears cookie; Next 16 `src/proxy.ts` redirects `/admin` and `/admin/*` without cookie to `/admin/login`; protected layout/page verify token via Supabase `/auth/v1/user` (`expired`/`forbidden`/`unavailable` notices); `/admin` placeholder dashboard cards; `admin/login` + protected layout `noindex`. 225 tests green (30 new), lint/typecheck/build green. Production browser check (port 3012, temp users cleaned up, env `ADMIN_EMAIL` override) passed: redirects, validation/wrong-cred/non-admin errors, cookie flags, logout revocation (old token 403), expired/forbidden redirects, mobile 390×844 + desktop 1440×900 no overflow, no page errors/favicon; screenshots reviewed.
- 2026-12-28 (agent): T-026 done — SEO basics per D-023: centralized `src/lib/seo/*` (site URL normalization, unique server title/description max 160 chars, canonical, Open Graph `ru_RU`/site name, Twitter summary, missing-server noindex metadata, approved-only sitemap builder/paginated repository, robots config); app integration `src/app/sitemap.ts` and `robots.ts` (dynamic), `src/app/icon.svg`, client `error.tsx` (Russian retry/catalog fallback), root `metadataBase` + default OG/Twitter, catalog metadata, server `generateMetadata` sharing React `cache`-wrapped `loadData`; `/add` title template duplication fixed (`Добавить сервер — MCmonitoring`). 195 tests green (9 new), lint/typecheck/build green. Production browser check (Playwright Edge, ports 3010/3011, temporary approved×2 + pending servers cleaned up, servers stopped): server metadata titles/descriptions unique and canonical/OG/Twitter URLs correct; catalog shows approved only and excludes pending; pending/unknown slugs return HTTP 404 with Russian page; sitemap lists approved servers only plus `/` and `/add`; robots disallows `/admin`/`/api/` and points to sitemap; `/icon.svg` 200 and no favicon requests/console errors; mobile 390×844 and desktop 1440×900 no horizontal overflow. Error boundary verified by temporarily adding a throwing test route (`/t026-error-check`, not committed): returns HTTP 500 with Russian error UI, retry + catalog buttons, catalog link works on mobile; temporary route removed and final build green.
- 2026-12-28 (agent): T-025 done — add-server form `/add` + `POST /api/submissions` (`src/lib/submissions/{types,repository,submit,form,index}.ts`, `src/components/add/AddServerForm.tsx`, `src/app/add/page.tsx`): field-level Russian validation messages, preserved values, pending insert, duplicate IP+port pre-check + DB constraint 409, slug `-2..-20`/random suffix retry, rate limit 3/hour per IP before parsing (429 + `Retry-After`), success card with catalog link/reset, shared client IP helper `src/lib/http/client-ip.ts`, whitespace-only port treated as missing (D-022). 186 tests green (22 new), lint/typecheck/build green. Production browser check (Playwright Edge, port 3009, temp seeded submission cleaned up, server stopped): mobile 390×844 — no overflow, empty/invalid submits show field errors, values preserved, valid submit 201 shows success card, DB row `status=pending` and absent from catalog, 4th submit from same IP shows 429 message; desktop 1440×900 — fields in two-column layout, no overflow; only expected fetch/favicon console noise, no page errors. Fixed duplicated `/add` title template after visual check.
- 2026-12-28 (agent): T-024 done — voting API hardening: shared sliding-window rate limiter `src/lib/rate-limit/limiter.ts` (10 requests/min per IP for votes, checked before body parsing; 429 `{error, code:"rate_limited"}` + `Retry-After`), repository unique-violation `23505` mapping tests, concurrent duplicate-vote test (one 200 + one 409), rate-limit per-IP isolation and invalid-request counting tests (D-021). 164 tests green (13 new), lint/typecheck/build green. Live production route smoke on port 3008: 10 malformed requests from one IP -> 400 each, 11th -> 429 `Retry-After: 60`, other IP -> 400; server stopped and temp logs removed. T-023 also committed (`5018af2`).
- 2026-12-28 (agent): T-023 done — server page graphs/statistics: day/week/month period switch, uptime/avg/peak summary cards + area charts (Recharts 3.11.3, D-020), no-data state, waiting-for-first-check still hides graphs, respects `display_metrics` toggles for chart visibility/player count/last-check time. Server-side aggregation: day raw `server_checks` 24 hourly UTC buckets; week/month `server_daily_stats` 7/30 daily buckets; `GET /api/servers/{slug}/stats?period=...` returns JSON with 400 invalid period/404 unknown. 151 tests green (26 new), lint/typecheck/build green. Visual check mobile 390×844 + desktop 1440 with temporary seeded data (cleaned up): period fetch works with correct totals, sparse hourly dots visible, empty week shows «нет данных», waiting server hides statistics, display toggles hide metrics; no overflow, only expected favicon 404 console noise.
- 2026-12-28 (agent): T-022 done — server page `/server/{slug}` with server info, status badge/waiting/offline/online states, copy-IP button, safe website/Discord links, MOTD, player count, vote card; voting API `POST /api/votes` with HMAC voter hash per UTC day, DB unique duplicate -> 409, functional UI; Russian 404 for missing/non-approved servers; `src/components/catalog/ServerCard.tsx` link prefetch restored. 125 tests green (17 new), lint/typecheck/build green. Browser check (Playwright Edge, 390×844 + 1440×900 with temporary seeded Supabase data, cleaned up) verified copy/vote/duplicate/reload, unchecked/offline servers, no horizontal overflow, HTTP 404 for pending/unknown slugs; console only expected 409 duplicate and missing favicon 404; temporarily added `loading.tsx` then removed it to preserve real HTTP 404. D-019 logged.
- 2026-12-28 (agent): T-021 done — catalog logic (`src/lib/catalog/{types,params,query,cards,view,index}.ts`) + repository (`repository.ts`: paged approved servers and last-24h checks, admin client), catalog components (`ServerCard`, `CatalogFilters`, `Pagination`), home page `/` with search/edition/tag/online filters, sort, pagination, empty/error states. 97 tests green, lint/typecheck/build green. Visual check 390×844 and 1440×900 with temporary seeded Supabase data (3 servers, cleaned up after): no horizontal scroll, card states online/offline/unknown, filtered/empty/out-of-range states verified. Disabled prefetch for future routes to avoid prefetch 404s.
- 2026-12-28 (agent): M2 started (Owner approved M1). T-020 done: palette tokens in Tailwind `@theme`, layout header/footer, UI kit (`Button`, `Badge`, `StatusBadge`, `Card`, `Input`, `Textarea`, `Select`, `Alert`, `EmptyState`, `Skeleton`), `/styleguide` preview, token/no-hardcoded-color tests. 76 tests green, build green; visual check at 390×844 and 1440×900 — no horizontal scroll.
- 2026-12-28 (agent): M1 done — T-011 zod validation (`src/lib/validation/server-schema.ts`), T-012 Java ping, T-013 Bedrock ping, T-014 stats aggregation (`src/lib/stats/aggregate.ts`), T-015 check runner (`src/lib/monitoring/runner.ts`, `supabase-repository.ts`, `src/lib/supabase/admin.ts`), T-016 protected `POST /api/cron/check` + `.github/workflows/check-servers.yml`. 74 tests green, lint/typecheck/build green, live cron smoke (401/200) passed; tag `stable-M1`.
- 2026-12-28 (agent): Supabase project created and connected (MCP + legacy anon/service_role keys in `.env`, admin user `laborer@goodmail.xom` confirmed). T-010 done: migration `0001_init.sql` applied via MCP (`init_schema`), `scripts/verify-schema.mjs` all checks passed (7 tables, RLS blocks anon writes, approved-only read).
- 2026-12-28 (agent): M0 done — Next.js 16 + React 19 + Tailwind 4 + TS 5.9 + Vitest 5 scaffold, placeholder page, 1 test green, lint/typecheck/build green; tag `stable-M0`.
- 2026-12-28 (agent): Phase 0–2 done — settings collected, interview done, docs created (spec, plan, agents, progress, decisions, README, .gitignore, .env.example, skills), spec approved by Owner, initial commit `21549a5`.
