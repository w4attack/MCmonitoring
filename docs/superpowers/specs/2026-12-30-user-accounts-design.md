# User accounts and submission attribution — design

Date: 2026-12-30
Status: awaiting Owner approval

## Intent

Visitors may optionally create a username + password account. Logging in is never required to submit a server: guests keep using the existing form with a required contact email. When a logged-in visitor submits, the server row records the account, so the admin can see who sent the suggestion. The account settings page includes a placeholder for connecting an email later, marked "в разработке". Admin settings choose how the contact-email field behaves for logged-in users.

## Goals

- Register, log in, log out, and change password with a username and password only.
- Attribute new submissions to the logged-in account; keep guest submissions working.
- Show submitter username (or "Гость") and contact email (when present) in the admin server list/detail.
- Add an admin setting with three modes for the logged-in contact-email field, defaulting to optional.
- Add a gear button in the admin header linking to `/admin/settings`.
- Add `/account` with username, password change, logout, and a disabled "Подключить почту" block with a "В разработке" badge.

## Non-goals

- Real email capture, verification, password reset by email, or email notifications.
- OAuth, admin accounts for other people, roles/permissions, account deletion, username changes, public user profiles.
- Linking votes or API keys to user accounts.
- Changing `spec.md`; this is an Owner-requested post-release enhancement.

## Constraints

- No new dependencies. Use Node `crypto.scrypt`, existing Supabase client, Zod, existing durable rate limiter and JSON body cap.
- Only the server (service role) reads/writes account tables; RLS stays enabled and public grants stay closed.
- Existing anonymous submissions and existing server rows must keep working unchanged.
- UI is Russian, token-only styling, accessible, mobile-first (360px) and desktop.

## Approaches considered

1. **Own account and session tables (chosen).** Store username, scrypt password hash, and hashed session tokens in Postgres; cookie holds the raw session token. Fits username-first login, needs no external auth configuration, gives long-lived sessions and straightforward password change. Costs more auth code, covered by focused tests.
2. **Supabase Auth with synthetic emails.** Store `username@users.local` in Supabase Auth and map usernames in a profile table. Less custom hashing/session code, but username-first login is faked through email, depends on Supabase email-confirmation settings, has a one-hour access token without refresh, and makes later real-email support harder. Rejected.

## Behavior

### Accounts and sessions

- Registration is open to everyone. Fields: username and password; no email.
- Username: 3–20 characters, Latin letters, digits, underscore (`/^[A-Za-z0-9_]+$/`); display preserves entered case; uniqueness and login are case-insensitive (`username_key = username.toLowerCase()`). Username cannot be changed after registration so admin attribution stays stable.
- Password: 8–128 characters. Stored as `scrypt$N$r$p$saltBase64$hashBase64` using Node `crypto.scrypt` (N=16384, r=8, p=1, 64-byte key), random 16-byte salt, constant-time comparison. Password may contain any characters.
- Successful registration or login creates a session: 32 random bytes, base64url in cookie; only SHA-256 of the token is stored. `expires_at` is a fixed 30 days from creation with no sliding renewal, matching the cookie (`mc_user_session`, `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`, 30 days).
- Logout deletes the session row and clears the cookie. Expired sessions are invalid; login is required again.
- Password change requires the current password. On success, all sessions for the account are deleted, a fresh session is created, and the cookie is replaced.
- Rate limits via the existing durable limiter: register 5/hour per IP, login 10/15 min per IP, password change 5/hour per user. Invalid attempts count. Consistent Russian errors; login never reveals whether a username exists.
- Already logged-in visitors visiting `/login` or `/register` are redirected to `/account`.

### Pages and navigation

- `/register`: username, password, submit; link to `/login`.
- `/login`: username, password, submit; link to `/register`.
- `/account`: protected server page; redirects to `/login` when not authenticated. Shows username, password-change form, logout button, and a disabled "Подключить почту" card with badge "В разработке" and explanatory text that email connection will appear later.
- Public header: guests see "Войти"; logged-in visitors see their username linking to `/account`. Logout lives on `/account` (and admin logout stays separate).
- Admin header gets an icon-only gear link to `/admin/settings` with accessible label "Настройки"; existing nav link stays.

### Submission contact email and attribution

Guests always see a required contact email field.

For logged-in users, admin setting `submission_contact_mode` controls the field:

| Mode | UI | Server behavior | Stored `contact_email` | Admin sees |
|---|---|---|---|---|
| `optional` (default) | field shown, optional | empty allowed; non-empty must be valid email | email or `null` | username + email if present |
| `hidden` | field not rendered | any supplied value is ignored/discarded | `null` | username only |
| `required` | field shown, required | empty rejected; valid email required | email | username + email |

- Default on migration is `optional`.
- For logged-in submissions, store `submitted_by` (account id) and `submitted_username` (snapshot) on `servers`. Guest submissions leave both `null` and keep the required email.
- Admin list/detail show "От: <username>" or "От: Гость", plus "Почта: <email>" or "Почта: не указана".
- Contact email becomes optional in the shared server schema; the submission handler enforces requiredness per guest/logged-in mode. Admin edit treats contact email as optional so servers created without one remain editable.
- Admin settings page gets a second card "Почта в заявках" with the three modes (radio/select + descriptions) and its own save button. Existing display-metrics card and API stay unchanged.

## Data model (migration `0004_user_accounts.sql`)

- `public.user_accounts`: `id uuid pk default gen_random_uuid()`, `username text not null`, `username_key text not null unique`, `password_hash text not null`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` (reuse `set_updated_at` trigger).
- `public.user_sessions`: `token_hash text primary key`, `user_id uuid not null references user_accounts(id) on delete cascade`, `created_at timestamptz not null default now()`, `expires_at timestamptz not null`; index on `(user_id)` and `(expires_at)`.
- `public.servers`: add `submitted_by uuid references user_accounts(id) on delete set null`, add `submitted_username text`, drop `not null` on `contact_email`.
- `public.site_settings`: insert `submission_contact_mode` = `"optional"` on conflict do nothing.
- RLS enabled on both new tables; revoke all from `anon`/`authenticated`; grant all to `service_role`. Existing server public policy unchanged, but table-level `select` on `servers` is replaced with column-level grants for anon/authenticated covering only public columns (`id, slug, name, ip, port, edition, description, tags, website_url, discord_url, status, verified, featured, created_at, updated_at`). `contact_email`, `submitted_by`, `submitted_username`, `reject_reason` stay admin/service-role only; public pages and API already read via the server client.
- Existing rows remain valid: `submitted_by = null`, `submitted_username = null`, existing emails untouched.

## APIs

- `POST /api/auth/register` — JSON `{username, password}`. 201 + session cookie; 400 field errors; 409 username taken; 429 with `Retry-After`; 503 on DB failure. Duplicate race maps unique violation to 409.
- `POST /api/auth/login` — JSON `{username, password}`. 200 + cookie; 400 validation; 401 generic "Неверный юзернейм или пароль."; 429; 503.
- `POST /api/auth/logout` — deletes session if present, clears cookie; 200 `{ok:true}` (idempotent).
- `POST /api/account/password` — authenticated; JSON `{currentPassword, newPassword}`. 200 new cookie; 400 field validation and wrong current password (`currentPassword` error); 401 when not logged in; 429; 503.
- `POST /api/submissions` — optional session resolution; applies email mode and writes attribution fields. Auth is not required. Existing validation, duplicate, rate-limit and slug behavior preserved.
- `PUT /api/admin/settings/submission-contact` — admin-authenticated; JSON `{mode}`; 200 `{ok:true, mode}`; 400 invalid; 401/403/503 auth; 500 DB.
- All write routes keep admin/user auth and rate-limit checks before parsing when applicable, use `readJsonBody`, and never log passwords/hashes/tokens.

## Security notes

- No raw password, password hash, or raw session token is logged, returned, or stored in plaintext.
- Login compares against a dummy scrypt hash when the username is missing to reduce timing differences.
- Session lookup validates expiry; expired rows may be deleted lazily.
- Password change/session revocation prevents use of old cookies.
- Username validation rejects whitespace/control characters; JSON keys are not echoed into HTML.
- Admin-only user data (submitter, contact email, reject reason) is not selectable by anon/authenticated; public pages and API use the server client and public response shapes.

## Testing

- Unit: username/password validation; scrypt hash/verify (right/wrong password, malformed hash); session token generation/hash/cookie options; auth service register/login/logout/password change; duplicate username; generic login errors; address rate limits.
- Handlers/APIs: status codes, cookie set/clear, auth ordering, JSON cap, malformed input, DB unavailable.
- Settings: parse/default/validation for the three modes; repository load/save; new admin handler auth/validation/error.
- Submissions: guest required email; logged-in optional/hidden/required matrix including hidden mode ignoring supplied email; attribution fields stored; admin update allows empty email.
- Admin repository/UI mapping: username/guest and email/no-email display; settings page renders mode controls; gear link.
- Migration contract/RLS live check: anon/authenticated denied on `user_accounts`/`user_sessions` and on `servers.contact_email`/`submitted_by`/`submitted_username`/`reject_reason`; anon can still read public server columns; service role works; default setting inserted; existing rows unchanged; temp rows cleaned up.
- Browser QA (mobile 390/360 and desktop 1440): register, logout, login, wrong password, username taken, password change invalid/valid, account email placeholder, guest submit, logged-in submit in all three modes, admin sees username/email, admin gear/settings save/reload, no overflow/page/console errors; temp rows cleaned.

## Acceptance criteria

- A visitor can register and log in with only username + password; login is optional for submitting.
- Logged-in submissions show the submitting username in admin; guest submissions show "Гость".
- Contact email follows the admin-selected mode for logged-in users; guests always need one; default is optional.
- Admin can change the mode at `/admin/settings`, reached from the gear button, and the choice persists.
- Account settings shows the email block as "В разработке" without pretending email works.
- Existing guest submissions, display settings, admin auth, API v1, voting and public pages keep working; full suite/lint/typecheck/build green; live deployment verified.
