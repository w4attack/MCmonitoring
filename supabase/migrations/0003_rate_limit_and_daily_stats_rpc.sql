-- Rate limiting and atomic daily stats refresh

create table public.rate_limit_hits (
  key text not null check (char_length(key) between 1 and 512),
  hit_at timestamptz not null default now()
);

create index rate_limit_hits_key_hit_idx on public.rate_limit_hits (key, hit_at desc);
create index rate_limit_hits_hit_at_idx on public.rate_limit_hits (hit_at);

alter table public.rate_limit_hits enable row level security;

revoke all on table public.rate_limit_hits from public, anon, authenticated;
grant all on table public.rate_limit_hits to service_role;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_cutoff timestamptz;
  v_oldest timestamptz;
  v_count integer;
begin
  if p_key is null or char_length(p_key) < 1 or char_length(p_key) > 512 then
    raise exception 'Invalid rate limit key';
  end if;
  if p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'Invalid rate limit policy';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));

  v_cutoff := v_now - make_interval(secs => p_window_seconds);
  delete from public.rate_limit_hits
   where key = p_key
     and hit_at <= v_cutoff;
  delete from public.rate_limit_hits
   where hit_at <= v_now - interval '24 hours';

  select count(*)::integer, min(hit_at)
    into v_count, v_oldest
    from public.rate_limit_hits
   where key = p_key
     and hit_at > v_cutoff;

  if v_count >= p_limit then
    return query
      select
        false,
        0,
        greatest(
          1,
          ceil(extract(epoch from (v_oldest + make_interval(secs => p_window_seconds) - v_now)))::integer
        );
    return;
  end if;

  insert into public.rate_limit_hits (key, hit_at)
  values (p_key, v_now);

  return query select true, p_limit - v_count - 1, 0;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public;
revoke all on function public.consume_rate_limit(text, integer, integer) from anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

create or replace function public.refresh_server_daily_stats(
  p_server_id uuid,
  p_day date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_server_id is null or p_day is null then
    raise exception 'Invalid daily stats key';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_server_id::text || '|' || p_day::text, 0)
  );

  insert into public.server_daily_stats (
    server_id,
    day,
    checks_total,
    checks_online,
    avg_players,
    peak_players,
    updated_at
  )
  select
    p_server_id,
    p_day,
    count(*)::integer,
    (count(*) filter (where online))::integer,
    coalesce(round(avg(case when online then greatest(coalesce(players_online, 0), 0) end), 1), 0),
    coalesce(max(case when online then greatest(coalesce(players_online, 0), 0) end), 0)::integer,
    now()
  from public.server_checks
  where server_id = p_server_id
    and checked_at >= p_day::timestamp at time zone 'UTC'
    and checked_at < (p_day + 1)::timestamp at time zone 'UTC'
  having count(*) > 0
  on conflict (server_id, day) do update
  set
    checks_total = excluded.checks_total,
    checks_online = excluded.checks_online,
    avg_players = excluded.avg_players,
    peak_players = excluded.peak_players,
    updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.refresh_server_daily_stats(uuid, date) from public;
revoke all on function public.refresh_server_daily_stats(uuid, date) from anon, authenticated;
grant execute on function public.refresh_server_daily_stats(uuid, date) to service_role;
