-- LifeOS · sair do espaço, excluir conta e sincronização entre os dois aparelhos.

-- Quem sai leva o que é privado. O que era compartilhado fica com quem permanece, com a autoria intacta.
-- Se não restar ninguém, tudo do espaço volta a ser privado de quem saiu por último.
create function app_private.leave(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare hid uuid; fica uuid; t text;
begin
  select household_id into hid from public.household_members where user_id = p_user;
  if hid is null then return; end if;
  perform 1 from public.households where id = hid for update;
  select user_id into fica from public.household_members where household_id = hid and user_id <> p_user;
  for t in select name from app_private.record_tables loop
    if fica is not null then
      execute format($q$update public.%I set
          owner_id = case when owner_id = $1 then $2 else owner_id end,
          visibility = case when assigned_to = $1 then 'shared' else visibility end,
          assigned_to = nullif(assigned_to, $1)
        where household_id = $3 and (owner_id = $1 or assigned_to = $1)$q$, t) using p_user, fica, hid;
    else
      execute format($q$update public.%I set owner_id = $1, visibility = 'private', household_id = null, assigned_to = null
        where household_id = $2$q$, t) using p_user, hid;
    end if;
  end loop;
  update public.invitations set revoked_at = now() where household_id = hid and accepted_at is null and revoked_at is null;
  delete from public.household_members where user_id = p_user;
  if fica is null then delete from public.households where id = hid; end if;
end $$;

create function public.leave_household() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if app_private.my_household() is null then raise exception 'Você não faz parte de um espaço.'; end if;
  perform app_private.leave(auth.uid());
end $$;

-- Vale também para contas apagadas direto no painel do Supabase.
create function app_private.before_profile_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform app_private.leave(old.id); return old; end $$;
create trigger lifeos_leave before delete on public.profiles
  for each row execute function app_private.before_profile_delete();

-- Exige senha digitada nos últimos 5 minutos (dado do próprio token, não do aplicativo).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) m
    where m ->> 'method' = 'password' and to_timestamp((m ->> 'timestamp')::bigint) > now() - interval '5 minutes'
  ) then raise exception 'Confirme sua senha para excluir a conta.'; end if;
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.leave_household(), public.delete_my_account() to authenticated;

-- O Realtime aplica a mesma RLS. Quando algo deixa de ser compartilhado, o par é avisado por audit_logs.
do $$ declare t text; begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  for t in select name from app_private.record_tables
    union all select unnest(array['audit_logs', 'profiles', 'households', 'household_members', 'notifications', 'ai_messages']) loop
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

-- Fecha o EXECUTE que o PostgreSQL dá a todos por padrão. Só valem os grants explícitos.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'app_private'
      or (n.nspname = 'public' and p.proowner = (select oid from pg_roles where rolname = current_user)) loop
    execute format('revoke execute on function %s from public', f);
  end loop;
end $$;
