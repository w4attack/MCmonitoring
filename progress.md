# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: MCmonitoring | Phase: 3 Dev | Autonomy: B
- Current milestone: M1 (in progress) | Current task: T-015
- Last commit: see `git log` | Last stable tag: stable-M0
- Tests: 59 passed / 0 failed (as of 2026-12-28) + live schema/RLS check passed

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
| T-015 | Check runner service | todo | — |
| T-016 | Cron endpoint + GitHub Actions | todo | — |
| T-020 | Design system basics | todo | — |
| T-021 | Catalog page | todo | — |
| T-022 | Server page | todo | — |
| T-023 | Graphs | todo | — |
| T-024 | Voting API | todo | — |
| T-025 | Add-server form | todo | — |
| T-026 | SEO basics | todo | — |
| T-030 | Admin auth | todo | — |
| T-031 | Admin servers/moderation | todo | — |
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
1. T-011 validation (zod) → T-012 Java ping → T-013 Bedrock ping → T-014 stats.
2. T-015 check runner → T-016 cron endpoint + GitHub Actions.
3. M1 gate: full suite, tag `stable-M1`, report, wait for approval.

## Blocked / waiting for the Owner
- Nothing blocking M1.
- Non-blocking questions in `spec.md` §11 (Q-1 timezone, Q-2 tag list, Q-3 verified badge; defaults used).
- Deploy stage (T-940): Owner accounts GitHub/Supabase/Vercel will be needed.

## Known issues
- Owner's home folder `C:\Users\msale` is itself a Git repo (no commits). Project must get its own `.git` in `C:\Users\msale\Desktop\MCmonitoring` to avoid committing unrelated files.

## How to run (current)
- Install: `npm install` · Run: `npm run dev` · Test: `npm test` · Check: `npm run lint; npm run typecheck; npm run build`

## Handoff block (for a new chat or another model)
- Read first: `agents.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: Phase 2 — all docs created, waiting for Owner to say "approved".
- Do NOT: start coding before approval; commit outside project folder; edit `spec.md` without permission.
- Watch out: kit folder `example VIBECODE kit/` is reference material, ignored by git; Windows PowerShell 5.1 (no `&&`).

## Session log (newest first)
- 2026-12-28 (agent): Supabase project created and connected (MCP + legacy anon/service_role keys in `.env`, admin user `laborer@goodmail.xom` confirmed). T-010 done: migration `0001_init.sql` applied via MCP (`init_schema`), `scripts/verify-schema.mjs` all checks passed (7 tables, RLS blocks anon writes, approved-only read).
- 2026-12-28 (agent): M0 done — Next.js 16 + React 19 + Tailwind 4 + TS 5.9 + Vitest 5 scaffold, placeholder page, 1 test green, lint/typecheck/build green; tag `stable-M0`.
- 2026-12-28 (agent): Phase 0–2 done — settings collected, interview done, docs created (spec, plan, agents, progress, decisions, README, .gitignore, .env.example, skills), spec approved by Owner, initial commit `21549a5`.
