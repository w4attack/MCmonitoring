# MCmonitoring

Public catalog and monitoring website for Minecraft servers (Java + Bedrock): server list with live status, server pages with uptime/average-player graphs, server submission with moderation, admin panel, and public API v1 for launcher authors.

## Requirements
- Node.js 24.x (tested with v24.13.1), npm 11.x
- Git 2.52+
- Windows 10/11 + PowerShell (macOS/Linux also work)
- Accounts needed at deploy time: GitHub, Supabase, Vercel (free tiers)

## Setup
1. Clone/open this folder.
2. `npm install`
3. Copy `.env.example` to `.env` and fill in values (names only are listed in the example file).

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
- Migration: `supabase/migrations/0001_init.sql` (applied on Supabase project via MCP).
- Verify schema and RLS: `node scripts/verify-schema.mjs` (reads `.env`, never prints secrets; checks anon permissions, RPC access and the approved-only read policy with temporary rows cleaned up).

## Security
- Global security headers (CSP, `nosniff`, frame deny, referrer/permissions policies) and `X-Powered-By` disabled in `next.config.ts`.
- JSON request bodies are capped at 64 KiB (`413` above the limit; malformed JSON `400`).
- Supabase RLS is the authority: anon can read only approved servers; the service-role key stays server-side; cron requires constant-time Bearer secret check.

## Monitoring cron
- Endpoint: `POST /api/cron/check` with header `Authorization: Bearer <CRON_SECRET>`.
- Workflow: `.github/workflows/check-servers.yml` runs every 5 minutes and calls the endpoint.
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
`spec.md` (what), `plan.md` (order), `progress.md` (status), `decisions.md` (why), `agents.md` (rules for AI agents).

## Backup and restore
- Source code: GitHub repository (pushed at deploy).
- Data: Supabase Postgres (backups via Supabase dashboard; export manually for now).
- Secrets: stored in Vercel env vars + local `.env` (never committed).
