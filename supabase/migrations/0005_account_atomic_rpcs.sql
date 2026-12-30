-- Atomic account registration and password change RPCs
-- Each function runs in one transaction so partial account/session states are impossible.

create or replace function public.register_account(
  p_username text,
  p_username_key text,
  p_password_hash text,
  p_token_hash text,
  p_expires_at timestamptz
)
returns table (id uuid, username text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.user_accounts;
begin
  insert into public.user_accounts (username, username_key, password_hash)
  values (p_username, p_username_key, p_password_hash)
  returning * into v_user;

  insert into public.user_sessions (token_hash, user_id, expires_at)
  values (p_token_hash, v_user.id, p_expires_at);

  return query select v_user.id, v_user.username;
end;
$$;

revoke all on function public.register_account(text, text, text, text, timestamptz) from public;
revoke all on function public.register_account(text, text, text, text, timestamptz) from anon, authenticated;
grant execute on function public.register_account(text, text, text, text, timestamptz) to service_role;

create or replace function public.change_account_password(
  p_user_id uuid,
  p_password_hash text,
  p_token_hash text,
  p_expires_at timestamptz
)
returns table (updated boolean)
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.user_accounts
     set password_hash = p_password_hash
   where id = p_user_id;
  if not found then
    return query select false;
    return;
  end if;

  delete from public.user_sessions where user_id = p_user_id;

  insert into public.user_sessions (token_hash, user_id, expires_at)
  values (p_token_hash, p_user_id, p_expires_at);

  return query select true;
end;
$$;

revoke all on function public.change_account_password(uuid, text, text, timestamptz) from public;
revoke all on function public.change_account_password(uuid, text, text, timestamptz) from anon, authenticated;
grant execute on function public.change_account_password(uuid, text, text, timestamptz) to service_role;
