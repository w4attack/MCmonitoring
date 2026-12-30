# Handover — MCmonitoring v1.0.0

## State
- Release: v1.0.0, **M-final complete**; all planned tasks T-001..T-950 done.
- Post-release: **T-970 user accounts + submission attribution** implemented, hardened (atomic RPCs, fail-closed settings, follow-ups), merged into `main`, and deployed to production; T-960 visual refresh also deployed.
- Live site: `https://mcmonitoring-gamma.vercel.app`
- GitHub: `https://github.com/w4attack/MCmonitoring` (`main`, tags `stable-M0`..`stable-M3`, `v1.0.0`)
- Supabase: migrations `0001_init.sql`, `0002_api_usage_increment.sql`, `0003_rate_limit_and_daily_stats_rpc.sql`, `0004_user_accounts.sql`, `0005_account_atomic_rpcs.sql`, `0006_account_username_checks.sql` applied (`user_accounts`, `account_atomic_rpcs`, username CHECKs live); production project holds the app data.
- Vercel: project `mcmonitoring-app`; production alias is the live site above; latest T-970 deployment `dpl_C5sg2M4fsHSuj7qPaqHSwmxP2Hvi`. Self-hosted/local development setup is in `README.md`.

## Verification (2026-12-30, T-970 + hardening + follow-ups)
- `npm test`: **568 passed / 0 failed**, 62 files; no skipped tests. `npm run lint`, `npm run typecheck`, `npm run build`: green.
- `node scripts/verify-schema.mjs` on live Supabase after migration 0006: **ALL CHECKS PASSED** (anon denied account tables, private `servers` columns, `register_account` and `change_account_password`; service-role account/session/RPC flows work; invalid username/key rejected; temp rows cleaned; default `submission_contact_mode = "optional"`).
- Browser QA on production build (desktop 1440×900, mobile 390×844, 360px overflow checks): 73 checks / 19 screenshots / 25 overflow checks passed — register, duplicate username 409, login wrong/right, password change invalid/valid with old-session invalidation, R1 redirects, `/account` placeholder, guest required email, logged-in submissions in optional/hidden/required modes (including crafted hidden malformed email stored null), admin attribution list/detail, gear link, setting persistence/restore, logout/expired/bogus cookies; temp rows cleaned to 0 and mode restored to `optional`.
- Production smoke (post-hardening): `/login`/`/register`/`/admin/login` 200; anonymous `/account` 307 → `/login`; `/admin/settings` 307 → `/admin/login`; unauthorized admin setting API 401; admin bad login 401; guest submission validation 400; overlong login password 400; temporary account register 201 → `/account` 200 → logout 200 → old cookie 307; case-insensitive login 200 → `/account` 200 → logout 200 → old cookie 307; temp user and smoke rate-limit rows deleted.
- Previous release checks (2026-12-29): live smoke, found/API/cron checks, GitHub Actions dispatch run `52572821221`, secrets `SITE_URL`/`CRON_SECRET`, `vercel inspect` cron timeout 60. Production admin login was not exercised in the T-970 smoke because the existing admin password was not available to the agent; local T-970 QA covered admin login/settings.

## Operations
- Public accounts: `/register` (username 3–20 `[A-Za-z0-9_]`, password 8–128), `/login`, `/account` (password change, logout, disabled email placeholder). Sessions use HttpOnly `mc_user_session` cookie (30-day fixed expiry; hashed tokens in `user_sessions`); passwords are scrypt hashes in `user_accounts`. Accounts are optional for submitting; guests still need a contact email.
- Admin contact-email mode: `/admin/settings` → «Почта в заявках» (`optional` default / `hidden` / `required` for logged-in users); gear icon in admin header links to settings. Admin servers list/detail show «От: username/Гость» and «Почта: email/не указана».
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
- T-970 hardening/follow-ups (D-035/D-036): register/password-change are atomic RPCs (`0005`), settings load failure is fail-closed (503 on submit; `/add` renders `required`), login caps passwords at 128 before scrypt, logout revocation failure returns 503 without clearing the cookie, duplicate limiter defaults/error parsers removed, DB CHECKs on username/username_key format and lowercase consistency (`0006`), expired `user_sessions` rows are deleted best-effort on successful login. Still deferred: page-level tests for settings-card loading/R1 redirects (covered by browser QA).

## Continue
Read `agents.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md` in that order before making changes. Future changes should keep tests/lint/typecheck/build green, update `progress.md`, and add new migrations rather than editing applied ones.
