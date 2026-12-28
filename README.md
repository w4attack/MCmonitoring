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
`npm run dev` (once T-002 completes; not set up yet)

## Test
`npm test` (once T-002 completes; not set up yet)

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
src/                                                         — Next.js app (created in T-002)
supabase/migrations/                                         — SQL schema + RLS (T-010)
.github/workflows/                                           — cron scheduler (T-016)
skills/                                                      — task-specific agent instructions
example VIBECODE kit/                                        — reference kit (ignored by git)
```

## Docs
`spec.md` (what), `plan.md` (order), `progress.md` (status), `decisions.md` (why), `agents.md` (rules for AI agents).

## Backup and restore
- Source code: GitHub repository (pushed at deploy).
- Data: Supabase Postgres (backups via Supabase dashboard; export manually for now).
- Secrets: stored in Vercel env vars + local `.env` (never committed).
