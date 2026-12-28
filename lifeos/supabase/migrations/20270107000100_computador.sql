-- LifeOS · Custo zero: a assistente funciona por regras e, se a pessoa quiser, com uma IA aberta no computador da casa.
-- O computador só conhece uma fila: recebe um texto, devolve um texto. Nunca lê tabela nenhuma.

alter table public.user_preferences add column assistant_home_ai boolean not null default false;
grant update (assistant_home_ai) on public.user_preferences to authenticated;

create table public.home_computers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(), seen_at timestamptz);
create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  payload jsonb not null check (pg_column_size(payload) < 100000),
  status text not null default 'pending' check (status in ('pending', 'taken', 'done', 'failed')),
  result text check (char_length(result) < 20000),
  created_at timestamptz not null default now());
create index on public.ai_jobs (created_at) where status = 'pending';
create index on public.ai_jobs (user_id);

alter table public.home_computers enable row level security;
alter table public.ai_jobs enable row level security;
revoke all on public.home_computers, public.ai_jobs from anon, authenticated;
grant select (id, user_id, created_at, seen_at), delete on public.home_computers to authenticated;
grant select, insert (payload), delete on public.ai_jobs to authenticated;
-- O par vê que existe um computador ligado, para decidir se quer usar; só quem ligou pode desligar.
create policy ver on public.home_computers for select to authenticated using (user_id = (select auth.uid()) or app_private.is_member(app_private.my_household(), user_id));
create policy apagar on public.home_computers for delete to authenticated using (user_id = (select auth.uid()));
create policy proprio on public.ai_jobs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Quem um computador atende: a pessoa que o ligou e o par dela, cada um só se tiver autorizado.
create function app_private.served_by(p_owner uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_preferences p where p.user_id = p_user and p.assistant_home_ai)
    and (p_owner = p_user or exists (select 1 from public.household_members a join public.household_members b using (household_id) where a.user_id = p_owner and b.user_id = p_user))
$$;

create function public.connect_home_computer() returns text
language plpgsql security definer set search_path = '' as $$
declare t text := 'lifeos_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  insert into public.home_computers (user_id, token_hash) values (auth.uid(), encode(extensions.digest(t, 'sha256'), 'hex'))
    on conflict (user_id) do update set token_hash = excluded.token_hash, created_at = now(), seen_at = null;
  return t;
end $$;

create function public.home_ai_ready() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.home_computers c where c.seen_at > now() - interval '60 seconds' and app_private.served_by(c.user_id, (select auth.uid())))
$$;

-- As duas funções abaixo são chamadas pelo computador, sem conta: o código secreto é a identidade.
create function public.home_take(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.home_computers; j public.ai_jobs;
begin
  select * into c from public.home_computers where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if c.id is null then raise exception 'Código não reconhecido.' using errcode = 'P0001'; end if;
  if c.seen_at is null or c.seen_at < now() - interval '20 seconds' then
    update public.home_computers set seen_at = now() where id = c.id;
    delete from public.ai_jobs where created_at < now() - interval '5 minutes';
  end if;
  update public.ai_jobs set status = 'taken' where id = (
    select x.id from public.ai_jobs x where x.status = 'pending' and x.created_at > now() - interval '45 seconds' and app_private.served_by(c.user_id, x.user_id)
    order by x.created_at limit 1 for update skip locked) returning * into j;
  return case when j.id is null then null else jsonb_build_object('id', j.id, 'pedido', j.payload) end;
end $$;

create function public.home_finish(p_token text, p_id uuid, p_result text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare dono uuid;
begin
  select user_id into dono from public.home_computers where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if dono is null then raise exception 'Código não reconhecido.' using errcode = 'P0001'; end if;
  update public.ai_jobs set status = case when p_result is null then 'failed' else 'done' end, result = left(p_result, 19000)
    where id = p_id and status = 'taken' and app_private.served_by(dono, user_id);
  return found;
end $$;

revoke execute on function app_private.served_by(uuid, uuid), public.connect_home_computer(), public.home_ai_ready(), public.home_take(text), public.home_finish(text, uuid, text) from public, anon, authenticated;
grant execute on function public.connect_home_computer(), public.home_ai_ready() to authenticated;
grant execute on function public.home_take(text), public.home_finish(text, uuid, text) to anon;
