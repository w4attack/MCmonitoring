-- User accounts, sessions and submission attribution
-- Security: RLS enabled; account tables are service-role only; public server reads use column grants.

create table public.user_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  username_key text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_accounts_set_updated_at
before update on public.user_accounts
for each row execute function public.set_updated_at();

create table public.user_sessions (
  token_hash text primary key,
  user_id uuid not null references public.user_accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index user_sessions_user_id_idx on public.user_sessions (user_id);
create index user_sessions_expires_at_idx on public.user_sessions (expires_at);

alter table public.servers
  add column submitted_by uuid references public.user_accounts (id) on delete set null,
  add column submitted_username text;

alter table public.servers alter column contact_email drop not null;

insert into public.site_settings (key, value)
values ('submission_contact_mode', '"optional"'::jsonb)
on conflict (key) do nothing;

alter table public.user_accounts enable row level security;
alter table public.user_sessions enable row level security;

revoke all on table public.user_accounts from public, anon, authenticated;
revoke all on table public.user_sessions from public, anon, authenticated;
grant all on table public.user_accounts to service_role;
grant all on table public.user_sessions to service_role;

-- Replace table-level public server read with public columns only.
revoke select on table public.servers from anon, authenticated;
grant select (id, slug, name, ip, port, edition, description, tags, website_url, discord_url, status, verified, featured, created_at, updated_at) on table public.servers to anon, authenticated;
