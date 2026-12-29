# MCmonitoring

Public catalog and monitoring website for Minecraft servers (Java + Bedrock): server list with live status, server pages with uptime/average-player graphs, server submission with moderation, admin panel, and public API v1 for launcher authors.

## Requirements
- Node.js 24.x (tested with v24.13.1), npm 11.x
- Git 2.52+
- Windows 10/11 + PowerShell (macOS/Linux also work)
- Accounts needed at deploy time: GitHub, Supabase, Vercel (free tiers)

## Setup
1. Clone this repository and open the folder.
2. `npm install`
3. Create a Supabase project and run the migrations in `supabase/migrations/` in order (`0001`, `0002`, `0003`) in the Supabase SQL editor; create a Supabase Auth user with the email you will use for admin login.
4. Copy `.env.example` to `.env` and fill in the values (names only are listed in the example file); set `ADMIN_EMAIL` to the admin user's email. For local development keep `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.
5. Run `npm run dev`, open `http://localhost:3000`, and sign in at `/admin/login` with the admin user's email/password.

## Run
- Dev: `npm run dev` (http://localhost:3000)
- Build: `npm run build`
- Start after build: `npm run start`

## Test
- All tests: `npm test`
- Single test: `npx vitest run <path>`
- Type-check: `npm run typecheck`
- Lint: `npm run lint`

## Database
- Migrations (applied on the Supabase project via MCP, in order): `0001_init.sql`, `0002_api_usage_increment.sql`, `0003_rate_limit_and_daily_stats_rpc.sql`.
- Verify schema, RLS and service RPCs: `node scripts/verify-schema.mjs` (reads `.env`, never prints secrets; checks anon insert/read/RPC denial across sensitive tables/functions, approved-only read policy, service-role rate-limit/stats RPCs, and cleans up temporary rows).

## Security
- Global security headers (CSP, `nosniff`, frame deny, referrer/permissions policies) and `X-Powered-By` disabled in `next.config.ts`.
- JSON request bodies are capped at 64 KiB (`413` above the limit; malformed JSON `400`).
- Supabase RLS is the authority: anon can read only approved servers; the service-role key stays server-side; cron requires constant-time Bearer secret check.
- Vote, submission and public API rate limits are enforced through the shared Postgres `consume_rate_limit` RPC (`rate_limit_hits`, service-role only); the in-memory limiter is used only in tests or as a logged fallback when the database is unavailable.
- Daily stats are rebuilt atomically from `server_checks` by the `refresh_server_daily_stats` RPC, avoiding cron overlap races.

## Monitoring cron
- Endpoint: `POST /api/cron/check` with header `Authorization: Bearer <CRON_SECRET>`; route sets `maxDuration = 60` for Vercel function time limits.
- Workflow: `.github/workflows/check-servers.yml` runs every 5 minutes and calls the endpoint with `curl --max-time 55`.
- GitHub repository secrets required: `SITE_URL` (deployed site base URL) and `CRON_SECRET` (same value as env).

## Environment variables
| Name | Purpose | Required |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (client) | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) | yes |
| `CRON_SECRET` | Secret token for `/api/cron/check` | yes |
| `ADMIN_EMAIL` | Email allowed into admin panel | yes |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for SEO/links | yes |

## Deployment
- Live site: `https://mcmonitoring-gamma.vercel.app` (Vercel project `mcmonitoring-app`).
- Production Vercel env: all variables above; `NEXT_PUBLIC_SITE_URL=https://mcmonitoring-gamma.vercel.app`.
- GitHub repository: `https://github.com/w4attack/MCmonitoring`; Actions secrets: `SITE_URL` (production alias) and `CRON_SECRET`.
- Deploy path: currently Vercel CLI from the local checkout. Vercel GitHub auto-deploy is not connected yet; add a GitHub Login Connection in the Vercel account/dashboard and link the repository if automatic deploys on push are wanted.
- Rollback: Vercel dashboard → Deployments → previous deployment → Promote/Rollback, or redeploy a previous Git commit with the Vercel CLI. Database migrations are forward-only; restore from a Supabase backup if needed.
- Do not use deployment-specific `*.vercel.app` URLs for public checks: they are protected by Vercel Authentication; use the production alias.

## Project structure
```
spec.md / plan.md / agents.md / progress.md / decisions.md   — process docs
notes.md                                                     — interview notes (Russian)
src/app/                                                     — Next.js App Router pages and layout
src/lib/                                                     — shared logic (validation, stats, minecraft ping)
supabase/migrations/                                         — SQL schema + RLS
scripts/verify-schema.mjs                                    — live schema/RLS check
.github/workflows/                                           — cron scheduler
skills/                                                      — task-specific agent instructions
example VIBECODE kit/                                        — reference kit (ignored by git)
```

## Docs
`spec.md` (what), `plan.md` (order), `progress.md` (status), `decisions.md` (why), `agents.md` (rules for AI agents), `HANDOFF.md` (release handover and operational notes).

## Backup and restore
- Source code: `https://github.com/w4attack/MCmonitoring` (also mirrored by local commits/tags).
- Site: live at `https://mcmonitoring-gamma.vercel.app`; use Vercel instant rollback/deployments to restore a prior release.
- Data: Supabase Postgres (backups via Supabase dashboard; export manually for now).
- Secrets: stored in Vercel env vars + local `.env` (never committed).
