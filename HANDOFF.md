# Handover — MCmonitoring v1.0.0

## State
- Release: v1.0.0, **M-final complete**; all planned tasks T-001..T-950 done.
- Live site: `https://mcmonitoring-gamma.vercel.app`
- GitHub: `https://github.com/w4attack/MCmonitoring` (`main`, tags `stable-M0`..`stable-M3`, `v1.0.0`)
- Supabase: migrations `0001_init.sql`, `0002_api_usage_increment.sql`, `0003_rate_limit_and_daily_stats_rpc.sql` applied; production project holds the app data.
- Vercel: project `mcmonitoring-app`; production alias is the live site above. Self-hosted/local development setup is in `README.md`.

## Verification (2026-12-29)
- `npm test`: **403 passed / 0 failed**, 48 files; no skipped tests.
- `npm run lint`, `npm run typecheck`, `npm run build`: green.
- `node scripts/verify-schema.mjs` on live Supabase: **35 checks passed**, temporary rows cleaned up.
- Live production smoke: home/robots/sitemap/api-docs/add/admin-login 200; missing server 404; `/admin` 307 → `/admin/login`; unauthorized cron/API 401; admin bad login 401.
- Authorized cron (`POST /api/cron/check`) returned 200 and created a temporary check + daily stat; temporary API key list/detail returned 200 with durable usage `requests=2`; `vercel inspect --json` confirmed cron function `timeout=60`; all temporary production rows/key deleted (`0` left).
- GitHub Actions workflow dispatch run `52572821221` succeeded; secrets `SITE_URL` and `CRON_SECRET` are configured.

## Operations
- Admin panel: `/admin/login` (Supabase Auth user whose email matches `ADMIN_EMAIL`). Admin sessions use the access-token cookie only and require re-login after expiry (~1 hour).
- Public API docs: `/api-docs`; launchers authenticate with `X-API-Key` created in `/admin/api-keys`.
- Cron: `.github/workflows/check-servers.yml` calls `POST /api/cron/check` every 5 minutes with `Authorization: Bearer <CRON_SECRET>` and `curl --max-time 55`.
- Env vars (set in Vercel for production/preview/development; names only in `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `ADMIN_EMAIL`, `NEXT_PUBLIC_SITE_URL`. Production `NEXT_PUBLIC_SITE_URL` is the live alias; local `.env` stays `http://localhost:3000`.
- Deploying: Vercel auto-deploy from GitHub is **not connected yet** because the Vercel account needs a GitHub Login Connection. Deploy from the local checkout with the Vercel CLI, or connect GitHub in Vercel and link `w4attack/MCmonitoring` to `mcmonitoring-app` for automatic deploys. After changing env vars, redeploy.
- Rollback: Vercel dashboard → Deployments → previous deployment → Promote/Rollback, or redeploy a previous commit via CLI. Migrations are forward-only; restore from Supabase backup if needed.
- Never commit `.env`, `.env.local`, or `.vercel/`; never print secrets.

## Residual notes (accepted for v1)
- Spec open questions Q-1..Q-3 use documented defaults (UTC display, default tag list, manual verified badge).
- Browser/API rate limits use the shared Postgres `consume_rate_limit` RPC; if the DB RPC is unavailable, the app falls back to per-instance memory limits and logs the error.
- Rejected server IP+port stays blocked from resubmission (admin can edit/approve/delete the row).
- Submission validation permits private/loopback addresses; manual moderation is the control.
- Client IP rate limits trust `X-Forwarded-For` (Vercel overwrites it in production; spoofable locally).
- `recharts@3.11.3` (+ `react-is` peer) is the only added chart dependency (D-020).
- Deployment-specific `*.vercel.app` URLs are SSO-protected; always use the production alias.
- API monetization/billing is informational only in v1 (not implemented).

## Continue
Read `agents.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md` in that order before making changes. Future changes should keep tests/lint/typecheck/build green, update `progress.md`, and add new migrations rather than editing applied ones.
