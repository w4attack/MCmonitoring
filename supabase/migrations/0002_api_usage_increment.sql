create or replace function public.increment_api_usage(p_key_id uuid, p_day date)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.api_usage_daily (key_id, day, requests)
  values (p_key_id, p_day, 1)
  on conflict (key_id, day)
  do update set requests = public.api_usage_daily.requests + 1
  returning requests;
$$;

revoke all on function public.increment_api_usage(uuid, date) from public;
revoke all on function public.increment_api_usage(uuid, date) from anon, authenticated;
grant execute on function public.increment_api_usage(uuid, date) to service_role;
