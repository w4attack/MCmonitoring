# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: MCmonitoring | Phase: 2 Docs (waiting for Owner approval) | Autonomy: B
- Current milestone: M0 (not started) | Current task: — 
- Last commit: 21549a5 chore: initial project documents | Last stable tag: none
- Tests: 0 passed / 0 failed (no code yet)

## Tasks
| ID | Name | Status | Commit |
|---|---|---|---|
| T-001 | Init Git, .gitignore, .env.example, folders | todo | — |
| T-002 | Next.js + TS + Tailwind + Vitest scaffold | todo | — |
| T-003 | README skeleton + skills | todo | — |
| T-010 | Supabase schema + RLS | todo | — |
| T-011 | Validation module (zod) | todo | — |
| T-012 | Java ping | todo | — |
| T-013 | Bedrock ping | todo | — |
| T-014 | Stats aggregation | todo | — |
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
1. Wait for Owner approval of `spec.md` + `plan.md`.
2. Start M0: T-001 → T-002 → T-003.
3. Report at M0 gate (`stable-M0`), wait for approval.

## Blocked / waiting for the Owner
- Approval of `spec.md` and `plan.md` (with corrections if any).
- Non-blocking questions in `spec.md` §11 (Q-1 timezone, Q-2 tag list, Q-3 verified badge).

## Known issues
- Owner's home folder `C:\Users\msale` is itself a Git repo (no commits). Project must get its own `.git` in `C:\Users\msale\Desktop\MCmonitoring` to avoid committing unrelated files.

## How to run (current)
- Not set up yet (M0).

## Handoff block (for a new chat or another model)
- Read first: `agents.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: Phase 2 — all docs created, waiting for Owner to say "approved".
- Do NOT: start coding before approval; commit outside project folder; edit `spec.md` without permission.
- Watch out: kit folder `example VIBECODE kit/` is reference material, ignored by git; Windows PowerShell 5.1 (no `&&`).

## Session log (newest first)
- 2026-12-28 (agent): Phase 0–2 done — settings collected, interview done, docs created (spec, plan, agents, progress, decisions, README, .gitignore, .env.example, skills), initial commit planned.
