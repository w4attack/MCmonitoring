---
name: ui-testing
description: Load when a UI task is done and the site must be checked in a browser.
---
# Skill: ui-testing
> Loaded only when a task touches UI and a browser tool (Playwright / preview) is available.

## When to use
- Any UI task before claiming "done"; milestone visual gates (M2, M3, T-910).

## Inputs to read first
- `spec.md` §3 scenarios, §7 UI, §9 errors; the task's acceptance criteria in `plan.md`; `agents.md` commands.

## Steps
1. Start dev server (`npm run dev`) or use deployed preview URL.
2. Open **mobile viewport ~390×844** and **desktop ~1280×800**.
3. Run the relevant user scenario (S-1 visitor, S-2 submit, S-3 admin, S-4 API from docs).
4. Check browser console for errors on every visited page.
5. Take screenshots of key screens (catalog, server page, add form, admin) — mobile and desktop.
6. Test empty/error states where possible (empty catalog, 404 server, bad form input).
7. Fix issues found, re-run tests, repeat until clean.

## Checklist (must all be true before the task is "done")
- [ ] Scenario works on mobile and desktop.
- [ ] No console errors; no failed network requests caused by the app.
- [ ] No horizontal overflow at 360 px.
- [ ] Screenshots reviewed; text readable; palette matches spec.
- [ ] If no browser tool: list exact manual steps for the Owner and ask for confirmation.

## Common mistakes
- Testing only desktop; ignoring console errors; claiming "looks fine" without screenshots.
- Using real secrets/data on live deploy while testing; use test data or local env.
