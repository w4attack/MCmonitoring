-- MCmonitoring initial schema
-- Tables: servers, server_checks, server_daily_stats, votes, api_keys, api_usage_daily, site_settings
-- Security: RLS enabled on every table; anon can only SELECT approved servers.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Servers
create table public.servers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  ip text not null,
  port integer not null check (port between 1 and 65535),
  edition text not null check (edition in ('java', 'bedrock')),
  description text not null,
  tags text[] not null default '{}'::text[],
  website_url text,
  discord_url text,
  contact_email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  verified boolean not null default false,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint servers_ip_port_unique unique (ip, port)
);

create index servers_status_idx on public.servers (status);
create index servers_created_at_idx on public.servers (created_at desc);
create index servers_featured_idx on public.servers (featured);

create trigger servers_set_updated_at
before update on public.servers
for each row execute function public.set_updated_at();

-- Status checks (one row per server per 5-minute bucket; re-runs upsert)
create table public.server_checks (
  id bigint generated always as identity primary key,
  server_id uuid not null references public.servers (id) on delete cascade,
  bucket_at timestamptz not null,
  checked_at timestamptz not null default now(),
  online boolean not null,
  players_online integer check (players_online is null or players_online >= 0),
  players_max integer check (players_max is null or players_max >= 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  version text,
  motd text,
  constraint server_checks_server_bucket_unique unique (server_id, bucket_at)
);

create index server_checks_server_checked_idx on public.server_checks (server_id, checked_at desc);
create index server_checks_checked_at_idx on public.server_checks (checked_at);

-- Daily aggregates per server (UTC day)
create table public.server_daily_stats (
  server_id uuid not null references public.servers (id) on delete cascade,
  day date not null,
  checks_total integer not null default 0,
  checks_online integer not null default 0,
  avg_players numeric(8, 1) not null default 0,
  peak_players integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (server_id, day)
);

-- Votes: one per server per voter hash per UTC day
create table public.votes (
  id bigint generated always as identity primary key,
  server_id uuid not null references public.servers (id) on delete cascade,
  voter_hash text not null,
  day date not null,
  created_at timestamptz not null default now(),
  constraint votes_server_voter_day_unique unique (server_id, voter_hash, day)
);

create index votes_server_day_idx on public.votes (server_id, day);

-- API keys (store only hash; key_prefix for display)
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  key_prefix text not null,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Daily request counters per API key
create table public.api_usage_daily (
  key_id uuid not null references public.api_keys (id) on delete cascade,
  day date not null,
  requests integer not null default 0 check (requests >= 0),
  primary key (key_id, day)
);

-- Site settings (display toggles etc.)
create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create trigger site_settings_set_updated_at
before update on public.site_settings
for each row execute function public.set_updated_at();

-- Default display settings
insert into public.site_settings (key, value)
values (
  'display_metrics',
  '{"uptime": true, "avgPlayers": true, "peakPlayers": true, "playersCount": true, "lastCheck": true}'::jsonb
)
on conflict (key) do nothing;

-- Row Level Security
alter table public.servers enable row level security;
alter table public.server_checks enable row level security;
alter table public.server_daily_stats enable row level security;
alter table public.votes enable row level security;
alter table public.api_keys enable row level security;
alter table public.api_usage_daily enable row level security;
alter table public.site_settings enable row level security;

-- Public visitors may read only approved servers
create policy "Public can read approved servers"
on public.servers
for select
to anon, authenticated
using (status = 'approved');

-- Explicit grants: no direct anon/authenticated access except approved servers read
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant select on public.servers to anon, authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
