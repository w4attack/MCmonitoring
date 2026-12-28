---
name: design-ui
description: Load for any task that creates or changes UI screens, layout, colors, or shared UI components.
---
# Skill: design-ui
> Loaded only when a task touches the website UI.

## When to use
- Creating or editing pages, components, layout, Tailwind theme, colors, responsive behavior.

## Inputs to read first
- `spec.md` §7 (UI/UX) and FR-11 palette; `plan.md` task acceptance criteria.

## Steps
1. Use only palette tokens from spec FR-11 (define them once in Tailwind theme; no random hex values in components).
2. Build mobile-first: base styles for 360 px, then `sm:` / `md:` / `lg:` breakpoints.
3. Use semantic HTML, labels for inputs, `aria-*` where needed, visible focus ring (`focus-visible`).
4. Reuse shared components (`Button`, `Badge`, `Card`, `Input`) instead of one-off styles.
5. All user-facing text in Russian; keep strings in code simple and clear.
6. Check empty, loading, error and offline states for every data view.
7. Ensure no horizontal scroll at 360 px and 1440 px.

## Checklist (must all be true before the task is "done")
- [ ] Colors only from palette tokens (`#0B1020`, `#121A2E`, `#22304A`, `#22C55E`, `#38BDF8`, `#E6EDF7`, `#94A3B8`, `#EF4444`, `#F59E0B`, `#FACC15`).
- [ ] Works at 360 px and 1200+ px.
- [ ] Keyboard focus visible; contrast ≥ 4.5:1 for normal text.
- [ ] Russian UI text; no lorem ipsum; no dead buttons.
- [ ] Loading / empty / error states exist.
- [ ] Full test suite + build green.

## Common mistakes
- Hardcoded colors outside tokens; tiny tap targets (< 44 px height for main buttons on mobile).
- Mobile-only or desktop-only layout; forgotten focus styles; overflowing long server names/MOTD.
- Adding a UI library without telling the Owner (log decision first).
