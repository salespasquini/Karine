-- LifeOS · Fase 9: Google Agenda. O acesso fica cifrado com uma chave que só a Edge Function conhece.
create table public.google_connections (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  state_hash text, verifier text, state_expires_at timestamptz,
  token text, calendar_id text not null default 'primary',
  send_mine boolean not null default true,
  connected_at timestamptz, synced_at timestamptz, syncing_until timestamptz, last_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

-- Par entre um compromisso daqui e um de lá. É o que evita duplicar.
create table public.google_links (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  google_id text not null, event_id uuid,
  origin text not null check (origin in ('google', 'lifeos')),
  local_version timestamptz, etag text,
  -- Excluído de um dos lados: o outro lado não recria.
  ignored boolean not null default false,
  primary key (user_id, google_id));
create unique index on public.google_links (user_id, event_id) where event_id is not null;

do $$ declare t text; begin
  foreach t in array array['google_connections', 'google_links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy proprio on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
create trigger touch before update on public.google_connections for each row execute function app_private.touch();
alter publication supabase_realtime add table public.google_connections;

-- Uma sincronização por pessoa de cada vez. Devolve true para quem conseguiu a vez; ela expira se a função cair.
create function public.google_take_turn() returns boolean
language sql security invoker set search_path = '' as $$
  with x as (update public.google_connections set syncing_until = now() + interval '90 seconds'
    where user_id = auth.uid() and (syncing_until is null or syncing_until < now()) returning 1)
  select exists (select 1 from x);
$$;
revoke execute on function public.google_take_turn() from public, anon;
grant execute on function public.google_take_turn() to authenticated;
