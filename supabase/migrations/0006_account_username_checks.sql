-- Database-level username format and key consistency checks.
-- Mirrors application validation: username 3-20 [A-Za-z0-9_], lowercase username_key = lower(username).

alter table public.user_accounts
  add constraint user_accounts_username_format_check
    check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  add constraint user_accounts_username_key_format_check
    check (username_key ~ '^[a-z0-9_]{3,20}$'),
  add constraint user_accounts_username_key_lower_check
    check (username_key = lower(username));
