# User Accounts and Submission Attribution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add optional username/password accounts so submissions can be attributed to users, add an account settings page with a placeholder email block, and add admin-configurable contact-email behavior plus an admin settings gear button.

**Architecture:** Own account/session tables in Supabase accessed only through the server service-role client; Node `scrypt` hashes passwords and hashed random tokens back an HttpOnly cookie. Public pages read the current user server-side; submissions accept guests or logged-in users and store a username snapshot. Admin settings gain a separate `submission_contact_mode` value.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind 4, Vitest, Supabase Postgres, Node `crypto`, Zod.

**Spec:** `docs/superpowers/specs/2026-12-30-user-accounts-design.md`

## Global Constraints

- No new dependencies.
- Never log, return, or store plaintext passwords or raw session tokens; only hashes in DB.
- Accounts are optional for submitting; guests always need a valid contact email.
- Default contact-email mode for logged-in users is `optional`.
- Password hashing: Node `scrypt`, N=16384, r=8, p=1, 64-byte key, 16-byte random salt, format `scrypt$16384$8$1$<saltBase64>$<hashBase64>`.
- Session cookie `mc_user_session`: 32 random bytes base64url, 30-day fixed expiry, `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`.
- Username: 3–20 `[A-Za-z0-9_]`, case-insensitive uniqueness/login. Password: 8–128 characters.
- Admin-only data (`contact_email`, `submitted_by`, `submitted_username`, `reject_reason`) must not be selectable by `anon`/`authenticated`.
- UI Russian, token-only styling, accessible, no horizontal overflow at 360px, mobile 390×844 and desktop 1440×900 checked.
- Full verification: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`; live migration/RLS and browser QA with temporary rows cleaned.

## Review Focus

- Two simultaneous registrations of the same username differing only by case must yield one success and one 409.
- A logged-in submission in `hidden` mode with a malformed email supplied by a crafted request must still succeed and store `contact_email = null`.
- Changing a password must invalidate old sessions, while the returned new session cookie works.
- Passwords over 128 characters must be rejected before hashing, and malformed stored hashes must fail login cleanly rather than throw.
- Expired or logged-out session cookies must be treated as unauthenticated on `/account` and submissions, and anonymous requests must not read private server columns.

---

### Task 1: Account validation, password hashing, and session tokens

**Files:**
- Create: `src/lib/accounts/validation.ts`
- Create: `src/lib/accounts/validation.test.ts`
- Create: `src/lib/accounts/password.ts`
- Create: `src/lib/accounts/password.test.ts`
- Create: `src/lib/accounts/session.ts`
- Create: `src/lib/accounts/session.test.ts`

**Interfaces:**
- Produces:
  - `USERNAME_MIN = 3`, `USERNAME_MAX = 20`, `PASSWORD_MIN = 8`, `PASSWORD_MAX = 128`
  - `parseRegisterInput(input: unknown): { success: true; data: { username: string; usernameKey: string; password: string } } | { success: false; errors: { username?: string; password?: string } }`
  - `parseLoginInput(input: unknown): { success: true; data: { username: string; usernameKey: string; password: string } } | { success: false; errors: { username?: string; password?: string; form?: string } }`
  - `parsePasswordChangeInput(input: unknown): { success: true; data: { currentPassword: string; newPassword: string } } | { success: false; errors: { currentPassword?: string; newPassword?: string } }`
  - `hashPassword(password: string): Promise<string>`
  - `verifyPassword(password: string, storedHash: string): Promise<boolean>`
  - `USER_SESSION_COOKIE = "mc_user_session"`, `USER_SESSION_TTL_SECONDS = 2592000`
  - `generateSessionToken(): string`, `hashSessionToken(token: string): string`
  - `userSessionCookieOptions(expiresAtMs: number, nowMs?: number, secure?: boolean)`, `clearUserSessionCookieOptions(secure?: boolean)`

- [ ] **Step 1: Write failing validation tests** covering valid username (`"Steve_1"`), stored key `"steve_1"`, invalid length/regex/non-string inputs, password min/max, password change matching fields, and Russian messages. Assert `parseLoginInput` returns generic form error only when input is not a valid shape and field errors otherwise.
- [ ] **Step 2: Run `npx vitest run src/lib/accounts/validation.test.ts`** and confirm failure because the module does not exist.
- [ ] **Step 3: Implement `validation.ts`** with Zod object schemas trimmed as appropriate, username regex, `usernameKey = username.toLowerCase()`, password max checked before any hashing, and field-error mapping like existing `parseServerForm`.
- [ ] **Step 4: Write failing password/session tests**:
  - `hashPassword` returns `scrypt$16384$8$1$...`; two hashes of the same password differ; `verifyPassword` accepts the right password, rejects wrong/malformed/empty stored hashes.
  - `generateSessionToken` returns URL-safe strings of at least 43 chars; `hashSessionToken` is 64-char hex and differs from the raw token.
  - Cookie options have `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `secure` true in production default, maxAge 30 days (at least 60), clear options maxAge 0.
- [ ] **Step 5: Run the new password/session tests** and confirm failure.
- [ ] **Step 6: Implement `password.ts` and `session.ts`** using `node:crypto` async `scrypt`, `timingSafeEqual`, `randomBytes`, `createHash("sha256")`, and cookie option helpers matching admin session style.
- [ ] **Step 7: Run `npx vitest run src/lib/accounts`** — all pass.
- [ ] **Step 8: Commit** `git add src/lib/accounts && git commit -m "feat(T-970): add account auth primitives"`.

### Task 2: Account tables, migration, and repository

**Files:**
- Create: `supabase/migrations/0004_user_accounts.sql`
- Create: `src/lib/accounts/types.ts`
- Create: `src/lib/accounts/repository.ts`
- Create: `src/lib/accounts/repository.test.ts`
- Create: `src/lib/accounts/migration.test.ts`
- Modify: `scripts/verify-schema.mjs`
- Modify: existing schema/migration tests that assert server columns/grants.

**Interfaces:**
- Produces:
  - `PublicUser { id: string; username: string }`
  - `UserCredentials { user: PublicUser; passwordHash: string }`
  - `AccountRepository` with:
    - `createUser(input: { username: string; usernameKey: string; passwordHash: string }): Promise<{ outcome: "created"; user: PublicUser } | { outcome: "username_taken" }>`
    - `findCredentialsByUsernameKey(usernameKey: string): Promise<UserCredentials | null>`
    - `findCredentialsByUserId(userId: string): Promise<UserCredentials | null>`
    - `updatePassword(userId: string, passwordHash: string): Promise<boolean>`
    - `createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void>`
    - `findUserBySessionTokenHash(tokenHash: string, now: Date): Promise<PublicUser | null>`
    - `deleteSession(tokenHash: string): Promise<void>`
    - `deleteSessionsForUser(userId: string): Promise<void>`
  - `createSupabaseAccountRepository(client: SupabaseClient): AccountRepository`

- [ ] **Step 1: Write migration contract test** asserting `0004_user_accounts.sql` creates `public.user_accounts` and `public.user_sessions`, `username_key` unique, session FK cascade, server columns `submitted_by`/`submitted_username`, nullable `contact_email`, setting `submission_contact_mode` default `optional`, RLS enabled on new tables, revoke of table select on servers, and column grants excluding private columns.
- [ ] **Step 2: Run it and confirm failure.**
- [ ] **Step 3: Write repository tests** with a fake Supabase client covering mapping, unique violation 23505 mapped to `username_taken`, null results, session lookup joining `user_accounts(username)`, expiry filter, delete calls, and thrown DB errors with context. Add one test that `findUserBySessionTokenHash` returns null for expired rows.
- [ ] **Step 4: Run repository tests and confirm failure.**
- [ ] **Step 5: Implement migration `0004_user_accounts.sql`** exactly per spec data model: UUID keys, `username_key text not null unique`, timestamps, trigger, session indexes, server columns/constraints, setting insert, RLS, revokes, public column grants on `servers` (`id, slug, name, ip, port, edition, description, tags, website_url, discord_url, status, verified, featured, created_at, updated_at`) and service-role grants. Update `metadata`/comments only if consistent with existing migrations.
- [ ] **Step 6: Implement `types.ts` and `repository.ts`** using existing `.from().select/insert/update/delete` patterns; map DB errors to readable `accountRepository:` messages; use `.select("user_accounts(id, username)")` or explicit relation aliases so returned row shape is deterministic.
- [ ] **Step 7: Update `scripts/verify-schema.mjs`** with checks that anon cannot select private server columns and cannot read/write `user_accounts`/`user_sessions`, service role can insert/select temp account+session, and cleanup temp account/session in `finally`.
- [ ] **Step 8: Run account tests and existing schema tests**; fix affected expectations without weakening contracts.
- [ ] **Step 9: Commit** `git add supabase/migrations/0004_user_accounts.sql src/lib/accounts scripts/verify-schema.mjs` plus touched tests; `git commit -m "feat(T-970): add account storage and RLS"`.

### Task 3: Account service, guards, API routes, and admin/user sessions

**Files:**
- Create: `src/lib/accounts/service.ts`, `service.test.ts`
- Create: `src/lib/accounts/guard.ts`, `guard.test.ts`
- Create: `src/lib/accounts/handlers.ts`, `handlers.test.ts`
- Create: `src/lib/accounts/index.ts`
- Create: `src/app/api/auth/register/route.ts`
- Create: `src/app/api/auth/login/route.ts`
- Create: `src/app/api/auth/logout/route.ts`
- Create: `src/app/api/account/password/route.ts`

**Interfaces:**
- Consumes Task 1 and Task 2 exports.
- Produces:
  - `export interface AccountServiceDeps { repository: AccountRepository; registerLimiter?: RateLimiter; loginLimiter?: RateLimiter; passwordLimiter?: RateLimiter; now?: () => Date }`
  - `registerAccount(input: unknown, deps: AccountServiceDeps, context: { ip: string }): Promise<{ status: "success"; user: PublicUser; sessionToken: string; expiresAt: Date } | { status: "invalid_input"; error: string; errors: Record<string, string> } | { status: "username_taken"; error: string } | { status: "rate_limited"; error: string; retryAfterSeconds: number } | { status: "unavailable"; error: string }>`
  - `loginAccount(input: unknown, deps: AccountServiceDeps, context: { ip: string }): Promise<{ status: "success"; user: PublicUser; sessionToken: string; expiresAt: Date } | { status: "invalid_input"; error: string; errors: Record<string, string> } | { status: "invalid_credentials"; error: string } | { status: "rate_limited"; error: string; retryAfterSeconds: number } | { status: "unavailable"; error: string }>`; uses dummy scrypt verification for unknown usernames.
  - `logoutAccount(sessionToken: string | null | undefined, deps: Pick<AccountServiceDeps, "repository">): Promise<void>`
  - `changeAccountPassword(userId: string, input: unknown, deps: AccountServiceDeps): Promise<{ status: "success"; sessionToken: string; expiresAt: Date } | { status: "invalid_input"; error: string; errors: Record<string, string> } | { status: "rate_limited"; error: string; retryAfterSeconds: number } | { status: "unavailable"; error: string }>`; invalid current password returns `invalid_input` with `errors.currentPassword`; changes password, deletes all user sessions, creates new session.
  - `resolveAccountSession(sessionToken: string | null | undefined, deps: Pick<AccountServiceDeps, "repository" | "now">): Promise<PublicUser | null>` — repository errors propagate.
  - `getRequestUser(): Promise<PublicUser | null>` (cached; propagates DB errors), `getCurrentUser(): Promise<PublicUser | null>` (catches errors to render public header gracefully), and `requireAccountPage(): Promise<PublicUser>` (redirect `/login` if null). All use `cookies()`.
  - Handlers return `Response` and set/clear `USER_SESSION_COOKIE`; route files delegate to handlers with `getClientIp(request.headers)` and default durable limiters (`createDurableRateLimiter` scopes `account-register`, `account-login`, `account-password`).
- Limits: register 5/hour/IP, login 10/15 min/IP, password 5/hour/user.

- [ ] **Step 1: Write failing service tests** with an in-memory repository and memory rate limiter. Include normal register/login/logout/password change, duplicate username, concurrent same-username registrations differing by case yielding one success and one `username_taken`, wrong password, unknown username timing path, malformed stored hash treated as invalid credentials, rate limit after N attempts, invalid input, repository failure mapped to unavailable, password change revoking old sessions, and expired session rejected.
- [ ] **Step 2: Run tests and confirm failure.**
- [ ] **Step 3: Implement `service.ts`** so all security checks and rate limits happen in the service; never include password/hash in returned errors/logs.
- [ ] **Step 4: Write failing handler/route tests** for 201/200/400/401/409/429/503 statuses, `Retry-After`, `Set-Cookie` flags, cookie cleared on logout, auth required for password route, and auth checked before body parsing on password route. Mock `cookies`/guard only at the route boundary.
- [ ] **Step 5: Implement `guard.ts`, `handlers.ts`, `index.ts`, and the four route files.** Use `NextResponse`, `readJsonBody`/`readJsonErrorResponse`, existing `getClientIp`, and React `cache` for `getRequestUser`; keep `getCurrentUser` as the error-swallowing public-header wrapper and use `getRequestUser` where attribution must not silently demote to guest.
- [ ] **Step 6: Run `npx vitest run src/lib/accounts src/app/api`** — all pass.
- [ ] **Step 7: Commit** `git add src/lib/accounts src/app/api/auth src/app/api/account && git commit -m "feat(T-970): add account service and auth routes"`.

### Task 4: Contact-email admin setting and gear button

**Files:**
- Create: `src/lib/settings/submission-contact.ts`, `submission-contact.test.ts`
- Modify: `src/lib/settings/validation.ts`, `validation.test.ts`
- Modify: `src/lib/settings/repository.ts`, `repository.test.ts`
- Modify: `src/lib/settings/handlers.ts`, `handlers.test.ts`
- Modify: `src/lib/settings/index.ts`
- Create: `src/app/api/admin/settings/submission-contact/route.ts`
- Create: `src/components/admin/SubmissionContactSettingsForm.tsx`
- Modify: `src/app/admin/(protected)/settings/page.tsx`
- Modify: `src/app/admin/(protected)/layout.tsx`

**Interfaces:**
- Produces:
  - `SUBMISSION_CONTACT_MODES = ["optional", "hidden", "required"] as const`, `SubmissionContactMode`
  - `DEFAULT_SUBMISSION_CONTACT_MODE = "optional"`
  - `SUBMISSION_CONTACT_OPTIONS` with Russian labels/descriptions: optional "Показывать поле, необязательно", hidden "Скрыть поле", required "Показывать поле, обязательно".
  - `parseSubmissionContactMode(value: unknown): SubmissionContactMode` (invalid/null defaults to `optional` for load).
  - `parseSubmissionContactModeInput(input: unknown): { success: true; data: SubmissionContactMode } | { success: false; error: string }`
  - `loadSubmissionContactMode(client): Promise<SubmissionContactMode>`, `saveSubmissionContactMode(client, mode): Promise<SubmissionContactMode>`
  - `handleUpdateSubmissionContactSetting(request, { authorize, save? })` statuses 200/400/401/403/500/503 via auth.
- Admin settings page loads display metrics and contact mode independently; shows error alert per failed card. Gear icon link in admin header points to `/admin/settings` with `aria-label="Настройки"`; keep existing nav link.

- [ ] **Step 1: Write failing tests** for mode constants/defaults, validation rejections (`"public"`, `null`, missing `mode`), Russian option labels, repo load fallback/malformed value and save upsert key `submission_contact_mode`, handler auth-before-body, 400/200/500, and default fallback when DB row absent.
- [ ] **Step 2: Run tests and confirm failure.**
- [ ] **Step 3: Implement settings module, handler, route, and form** following existing display settings patterns; form posts `{mode}` to `/api/admin/settings/submission-contact`, shows saved/error alerts, disables while submitting.
- [ ] **Step 4: Update settings page and admin header** with the new card and gear icon button; keep mobile layout wrapping cleanly.
- [ ] **Step 5: Run `npx vitest run src/lib/settings`** — all pass.
- [ ] **Step 6: Commit** `git add src/lib/settings src/components/admin/SubmissionContactSettingsForm.tsx src/app/api/admin/settings src/app/admin && git commit -m "feat(T-970): add submission contact email setting"`.

### Task 5: Submission attribution and contact-email modes

**Files:**
- Modify: `src/lib/validation/server-schema.ts`, `server-schema.test.ts` (or existing schema tests)
- Create: `src/lib/submissions/contact-policy.ts`, `contact-policy.test.ts`
- Modify: `src/lib/submissions/submit.ts`, `submit.test.ts`, `submit-security.test.ts`
- Modify: `src/lib/submissions/repository.ts`, `repository.test.ts`
- Modify: `src/lib/submissions/types.ts`
- Modify: `src/lib/submissions/form.ts`, `form.test.ts`
- Modify: `src/components/add/AddServerForm.tsx`
- Modify: `src/app/add/page.tsx`
- Modify: admin server schema validation/edit files touched by nullable email.

**Interfaces:**
- Changes:
  - `NormalizedServerInput.contactEmail: string | null`
  - `parseServerForm(input: unknown, options?: { contactEmailMode?: "required" | "optional" | "hidden" }): ParseServerFormResult`; default `"required"`; `hidden` strips input email before validation, `optional` maps empty/whitespace to `null`, `required` keeps required error.
  - `SubmissionSubmitter { id: string; username: string }`
  - `ServerSubmissionRepository.insertPending(input, slug, submitter: SubmissionSubmitter | null)`
  - `resolveSubmissionContactMode(user: PublicUser | null, loadMode: () => Promise<SubmissionContactMode>): Promise<"required" | "optional" | "hidden">` (guests always `required`; logged-in returns loaded mode; load failure falls back to `optional` only for logged-in).
  - `SubmissionDeps` adds `getRequestUser?: () => Promise<PublicUser | null>` (default wraps cached guard; DB errors propagate to a 500) and `loadContactMode?: () => Promise<SubmissionContactMode>`.
- `AddServerForm` accepts `{ contactEmailMode: "required" | "optional" | "hidden" }`; hides field when hidden, required only in required mode, label/hint for optional, omits value when hidden in payload; guest page passes required, logged-in page resolves setting with fallback optional.

- [ ] **Step 1: Write failing schema tests**: guest missing email rejected; optional empty -> `null`; optional valid normalized lowercase; hidden strips malformed supplied email and returns null; required missing rejected; admin-style optional update accepts null/empty.
- [ ] **Step 2: Run schema tests, confirm failure, implement schema changes.**
- [ ] **Step 3: Write failing submission tests** for: guest still requires email and has `submitted_by=null`; logged-in optional with email/without email; logged-in hidden ignores crafted email and stores null; logged-in required rejects empty; submitter passed to repository; logged-in rate limit keys remain per IP as before; auth lookup failure behavior (DB error maps to 500, not guest fallback).
- [ ] **Step 4: Implement `contact-policy.ts`, update `submit.ts`/`types.ts`/`repository.ts`** to pass `submitted_by`, `submitted_username`, nullable `contact_email`; update form helper/component/page.
- [ ] **Step 5: Update admin server schema/repository/edit calls** to use optional contact email mode so rows with null email still validate/save.
- [ ] **Step 6: Run `npx vitest run src/lib/submissions src/lib/validation`** and existing admin server tests — all pass.
- [ ] **Step 7: Commit** `git add src/lib/validation src/lib/submissions src/components/add src/app/add src/lib/admin-servers src/components/admin/AdminServerEditForm.tsx src/app/admin && git commit -m "feat(T-970): attribute submissions and apply contact modes"`.

### Task 6: Account pages, header login state, and admin submitter display

**Files:**
- Create: `src/components/account/RegisterForm.tsx`, `LoginForm.tsx`, `PasswordChangeForm.tsx`, `AccountLogoutButton.tsx`
- Create: `src/app/register/page.tsx`, `src/app/login/page.tsx`, `src/app/account/page.tsx`
- Modify: `src/components/layout/SiteHeader.tsx`
- Modify: `src/lib/admin-servers/types.ts`, `repository.ts`, `repository.test.ts`
- Modify: `src/components/admin/AdminServersList.tsx`
- Modify: `src/app/admin/(protected)/servers/page.tsx`, `src/app/admin/(protected)/servers/[id]/page.tsx`, `src/components/admin/AdminServerEditForm.tsx` and related types/tests.

**Interfaces:**
- Consumes Task 3 and Task 4/5 routes and types.
- Produces:
  - Public `/register`, `/login` pages with forms posting JSON to auth APIs, field errors, loading, links between pages; redirect to `/account` on success via `router.replace/refresh`.
  - `/account` server page guarded by `requireAccountPage()`, passing user to forms; shows password change, logout, and disabled "Подключить почту" card with `Badge` "В разработке".
  - `SiteHeader` becomes async server component: guest sees link "Войти" → `/login`; logged-in sees username link → `/account`; layout stays wrap-safe at 360px.
  - Admin `AdminServerListItem` adds `submitterUsername: string | null`; `contactEmail: string | null`; list/detail render "От: username" or "От: Гость" and "Почта: ..." / "Почта: не указана".

- [ ] **Step 1: Write failing admin repository tests** for nullable email and submitter fields in list/detail mapping and updates. Write tests for any new pure helpers (form parse errors/labels) before components.
- [ ] **Step 2: Implement admin types/repository/list/detail display and edit form email optional handling.**
- [ ] **Step 3: Build auth/account components and pages** with Russian labels, `autoComplete` (`username`, `new-password`, `current-password`), disabled submit states, and logout redirect/refresh.
- [ ] **Step 4: Update `SiteHeader`** to use `getCurrentUser` and show login/account link; verify no hydration mismatch by keeping auth display server-rendered.
- [ ] **Step 5: Run `npm test`** (or scoped tests then full) and `npm run typecheck` — all pass.
- [ ] **Step 6: Commit** `git add src/components/account src/app/register src/app/login src/app/account src/components/layout/SiteHeader.tsx src/lib/admin-servers src/components/admin src/app/admin && git commit -m "feat(T-970): add account pages and admin attribution UI"`.

### Task 7: Live migration/RLS, browser QA, docs, deploy

**Files:**
- Modify: `plan.md`, `progress.md`, `HANDOFF.md` if current deploy notes need update, `src/lib/design-tokens.test.ts` only if new classes violate token test.
- Use: `docs/superpowers/specs/2026-12-30-user-accounts-design.md`, `scripts/verify-schema.mjs`.
- Temporary: Playwright QA script/screenshots under `C:\Users\msale\AppData\Local\Temp\opencode`, never committed.

- [ ] **Step 1: Apply migration `0004_user_accounts.sql` to the live Supabase project** using the existing project migration workflow, then run `node scripts/verify-schema.mjs`. Confirm all checks pass, temp rows cleaned to 0, default setting `optional` exists.
- [ ] **Step 2: Run full verification** `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`. Confirm 0 failures.
- [ ] **Step 3: Browser QA on a production build** with seeded temporary data: register new user, duplicate username, login wrong/right, account placeholder, password change invalid/valid, guest submission (email required), logged-in submission in all 3 modes (including optional empty + email, hidden ignoring email, required empty rejected), admin sees username/guest and email/no email, gear link/settings persist, logout/expired cookie behavior. Check mobile 390×844 + 360px overflow and desktop 1440×900, review screenshots, assert no page/console errors except expected validation/401/404; clean all temp users/sessions/servers/settings back to default.
- [ ] **Step 4: Update `plan.md` with T-970 tasks checked, update `progress.md` with commit/test/QA/migration results**, and note any decisions. Commit docs separately if needed.
- [ ] **Step 5: Commit code/docs and push**, deploy via Vercel CLI, smoke-check production: `/login`/`/register` 200, guest submit validation, account registration/login/logout round-trip using a temporary production user then delete it, `/admin/settings` accessible after admin login, `/account` redirects when anonymous.
- [ ] **Step 6: Report to Owner in Russian** with DONE / Changes / Tests / Visual check / Commit / Decisions / Next / Need from you.

## Execution Handoff

Plan saved at `docs/superpowers/plans/2026-12-30-user-accounts.md`.
