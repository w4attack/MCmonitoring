---
name: deploy
description: Load when deploying to GitHub, Supabase, Vercel, or configuring cron secrets.
---
# Skill: deploy
> Loaded only for deployment / hosting tasks (T-940, env setup).

## When to use
- Creating GitHub repo and pushing code; creating Supabase project and applying migrations; deploying to Vercel; setting secrets.

## Inputs to read first
- `spec.md` §6 stack/secrets, `README.md` env vars, `agents.md` rules (ask before risky actions).
- Verify current Vercel/Supabase/GitHub UI/CLI docs before commands — do not rely on memory.

## Steps
1. Ask the Owner for any credentials needed or ask them to run browser steps; never ask to paste secrets in chat — use `.env` locally or platform dashboards.
2. Local checks: full test suite, lint, `npm run build` green; `.env` not committed (`git status`).
3. GitHub: create repository, push `main`; confirm `.gitignore` excludes `.env`, kit folder, build output.
4. Supabase: create project; run migrations; create admin user with `ADMIN_EMAIL`; set RLS; copy URL/keys to Vercel env.
5. Vercel: import GitHub repo; add env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `ADMIN_EMAIL`, `NEXT_PUBLIC_SITE_URL`); deploy; verify.
6. GitHub Actions: add repo secrets used by the workflow; verify cron endpoint with secret works; wait for one live run.
7. Smoke test live site: catalog, server page, add form, admin login, API with key, cron check creates new rows.
8. Record deploy URL and rollback steps in README/progress.

## Checklist (must all be true before the task is "done")
- [ ] Tests + build green before deploy.
- [ ] No secrets in repo (`git log -p` / file scan clean).
- [ ] Live site, admin, API, cron all verified.
- [ ] Rollback path known (Vercel instant rollback / previous commit).
- [ ] Owner has URL and knows how to update env vars.

## Common mistakes
- Committing `.env`; forgetting a Vercel env var; using service role key in client components.
- Forgetting to set `NEXT_PUBLIC_SITE_URL` (breaks SEO links); forgetting GitHub Actions secrets.
- Deploying untested migrations; applying migrations to the wrong Supabase project.
