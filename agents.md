# AGENTS.md: permanent rules for AI agents in this repository
> Read this file at the start of EVERY session. Keep it SHORT: details belong in `skills/`.
> OpenCode / Codex / Antigravity read `AGENTS.md`; Claude Code reads `CLAUDE.md`; Gemini CLI reads `GEMINI.md`.

## Owner settings
- Owner language: Russian (code, commits, technical docs: English)
- Autonomy mode: B  <!-- A = confirm after every task | B = confirm after every milestone | C = autopilot -->
- OS / shell: Windows 10/11, PowerShell
- Explanation level: simple, no jargon
- Has UI: yes (website, browser visual checks)
- Git remote: GitHub (code hosted on GitHub; deploy on Vercel)
- Multiple agents/models used: yes (keep `progress.md` very accurate)

## Project in one line
Public catalog and monitoring website for Minecraft servers (Java + Bedrock) with admin panel and public API for launchers.

## Source of truth: read in this order
1. `agents.md` (this file)  2. `progress.md`  3. `plan.md`  4. `spec.md`  5. `decisions.md`  6. relevant `skills/*/SKILL.md`
Conflict priority: **spec.md > plan.md > chat messages**. Never override `spec.md` without the Owner's explicit approval.

## Commands (keep up to date!)
- Install: `npm install`
- Run (dev): `npm run dev`
- Test (all): `npm test`
- Test (single): `npx vitest run <path>`
- Lint / type-check: `npm run lint` / `npx tsc --noEmit`
- Build: `npm run build`
(Commands will be confirmed during T-002.)

## NEVER (without the Owner's explicit permission)
- Edit or delete tests to make them pass. If a test looks wrong: stop, explain, ask.
- Edit `spec.md`. (Changes are proposed to the Owner, then logged in `decisions.md`.)
- Delete files/folders you did not create; overwrite Owner files; touch anything outside this folder.
- Run `git reset --hard`, force-push, rewrite history, delete branches/tags.
- Install global software, change system settings, use paid services, send data to third parties.
- Commit secrets, `.env`, keys, tokens, personal data. Print secrets in logs or chat.
- Add features, libraries or refactors that are not in `plan.md` ("while I'm here" changes).
- Invent APIs, functions, versions, requirements or test results.
- Claim "done" without running the tests and showing the result.

## Workflow per task (never skip steps)
1. Re-read `progress.md`, the task in `plan.md`, linked parts of `spec.md`.
2. Git checkpoint (clean tree, commit `chore: checkpoint before T-XXX` if needed).
3. Write tests from the acceptance criteria → run → they must FAIL for the right reason.
4. Write minimal code → tests green.
5. Run the FULL suite (+ lint/type-check). All green.
6. UI task? Check in a browser: mobile viewport (~390x844) + desktop, run the user scenario, screenshots, console errors.
7. Update `plan.md` (tick), `progress.md`, `decisions.md` (if any decision), README/commands (if changed).
8. Commit: `type(T-XXX): description` (feat / fix / test / refactor / docs / chore).
9. Report in the standard format. Continue or stop according to the Autonomy mode.

## Autonomy modes
- **A:** stop after every task and wait for "go".
- **B:** stop at the end of every milestone (tag `stable-Mx`) and wait for approval.
- **C:** continue through the plan; stop only for blocking questions, 3-strikes, risky actions, final result.
In ALL modes: ask before risky actions (the NEVER list above).

## Git rules
- Local Git is the safety net. Commit small and often. One logical change per commit.
- Note: the Owner's home folder has its own `.git`; this project MUST have its own `.git` in the project root. Never commit anything outside the project folder.
- Tag stable states: `stable-M0`, `stable-M1`, ... and `v1.0.0` for release.
- On breakage: read the real error, check `git diff`, fix minimally. If worse than the last good state: propose rollback (explain what is lost) and wait for OK.

## Testing rules
- TDD for logic: tests first, from `spec.md`. Cover normal cases, edge cases and errors.
- Mixed units/time zones, empty input, wrong input, rounding: always test.
- Tests are the contract. Failing test = the code is wrong, not the test (unless the Owner agrees otherwise).
- No flaky or skipped tests left behind. No `skip`/`xfail` without the Owner's OK.

## Failure rule
Same problem unsolved after 3 DIFFERENT attempts → STOP. Report: problem, what you tried, hypotheses, suggested options. Wait.

## Context rules
- The chat is NOT memory. Files are. Update `progress.md` after every task.
- Keep replies short. Do not dump whole files into the chat.
- Long chat / lost details → update `progress.md` + handoff block, commit, ask the Owner to start a fresh chat and use `example VIBECODE kit/vibecoding-kit/prompts/HANDOFF.md`.

## Security rules
- Secrets only in `.env` (ignored). `.env.example` has names only.
- Validate all external input (zod). No debug leftovers, no real data in tests.
- Prefer well-known, maintained libraries; pin versions; mention any new dependency to the Owner with a one-line reason.

## Communication
- Language: Russian. Plain words. Decisions → options + recommendation.
- Report format after each task: DONE / Changes / Tests / Visual check / Commit / Decisions / Next / Need from you.

## Skills index (name: when to load)
- `design-ui`: any task that creates or changes UI screens, layout, colors, components.
- `ui-testing`: visual checks of the site in a browser (mobile + desktop viewports).
- `deploy`: deployment to GitHub, Supabase, Vercel and cron secrets setup.
