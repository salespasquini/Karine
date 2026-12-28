-- LifeOS · padrão único de todo registro: dono, visibilidade, autoria e histórico.
--
-- owner_id    quem controla o registro. É quem enxerga quando privado e quem pode voltar a privá-lo.
-- created_by  autor original. Nunca muda (fica nulo apenas se a conta for excluída).
-- Autoria, datas e household_id são escritos aqui; o que o aplicativo mandar é ignorado.

create type public.visibility as enum ('private', 'shared', 'shared_assigned');

create table app_private.record_base (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  household_id uuid,
  visibility public.visibility not null default 'private',
  assigned_to uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  completed_by uuid,
  completed_at timestamptz,
  constraint visibilidade_coerente check (
    (visibility = 'private' and household_id is null and assigned_to is null)
    or (visibility = 'shared' and household_id is not null and assigned_to is null)
    or (visibility = 'shared_assigned' and household_id is not null and assigned_to is not null)
  )
);
create table app_private.record_tables (name text primary key, parent_col text, parent_table text);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  table_name text not null,
  record_id uuid not null,
  label text,
  action text not null check (action in ('created', 'updated', 'completed', 'reopened', 'deleted', 'shared', 'unshared')),
  actor_id uuid references public.profiles (id) on delete set null,
  changes jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (household_id, created_at desc);
create index on public.audit_logs (table_name, record_id, created_at desc);
create index on public.audit_logs (actor_id);
alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
create policy ver on public.audit_logs for select to authenticated
  using (household_id = (select app_private.my_household()));

-- BEFORE INSERT/UPDATE. Roda com o papel de quem chamou (não é security definer):
-- current_user só difere de "authenticated" dentro das funções internas do próprio banco.
-- Argumentos: coluna do pai, tabela do pai, e pares "coluna:tabela" de referências a conferir.
create function app_private.stamp() returns trigger
language plpgsql set search_path = '' as $$
declare
  uid uuid := auth.uid();
  novo boolean := tg_op = 'INSERT';
  linha jsonb;
  antiga jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  pai record;
  pai_id uuid;
  achou int;
  par text[];
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if uid is null then raise exception 'Entre na sua conta.'; end if;
  linha := to_jsonb(new);

  if novo then
    new.owner_id := uid; new.created_by := uid; new.created_at := now(); new.updated_by := null;
    if new.completed_at is not null then new.completed_at := now(); new.completed_by := uid;
    else new.completed_by := null; end if;
  else
    new.id := old.id; new.owner_id := old.owner_id;
    new.created_by := old.created_by; new.created_at := old.created_at;
    new.updated_by := uid;
    if new.completed_at is null then new.completed_by := null;
    elsif old.completed_at is null then new.completed_at := now(); new.completed_by := uid;
    else new.completed_at := old.completed_at; new.completed_by := old.completed_by; end if;
  end if;
  new.updated_at := now();

  -- Só dá para apontar para registros que a própria pessoa enxerga (a RLS responde).
  for i in 2 .. tg_nargs - 1 loop
    par := string_to_array(tg_argv[i], ':');
    if linha ->> par[1] is not null and (novo or linha -> par[1] is distinct from antiga -> par[1]) then
      execute format('select 1 from public.%I where id = $1', par[2]) into achou using (linha ->> par[1])::uuid;
      if achou is null then raise exception 'Registro relacionado não encontrado.'; end if;
    end if;
  end loop;

  if tg_argv[0] <> '' then pai_id := (linha ->> tg_argv[0])::uuid; end if;
  if pai_id is not null then
    -- Item de um registro maior herda dono e visibilidade dele.
    execute format('select owner_id, household_id, visibility from public.%I where id = $1', tg_argv[1])
      into pai using pai_id;
    if pai.owner_id is null then raise exception 'Registro principal não encontrado.'; end if;
    new.owner_id := pai.owner_id; new.household_id := pai.household_id;
    new.visibility := case when pai.visibility = 'private' then 'private' else 'shared' end;
  elsif new.visibility <> 'private' then
    new.household_id := app_private.my_household();
    if new.household_id is null then raise exception 'Crie ou entre no Nosso Espaço para compartilhar.'; end if;
  elsif not novo and old.visibility <> 'private' and old.owner_id <> uid then
    raise exception 'Só quem controla o registro pode torná-lo privado.';
  end if;

  if new.visibility = 'private' then
    if new.assigned_to is not null and (novo or new.assigned_to is distinct from old.assigned_to) then
      raise exception 'Compartilhe o registro para definir um responsável.';
    end if;
    new.household_id := null; new.assigned_to := null;
  elsif new.assigned_to is null then
    new.visibility := 'shared';
  else
    if not app_private.is_member(new.household_id, new.assigned_to) then
      raise exception 'O responsável precisa fazer parte do Nosso Espaço.';
    end if;
    new.visibility := 'shared_assigned';
  end if;
  return new;
end $$;

-- Mantém o quadro Kanban e a conclusão sempre de acordo. Roda antes de stamp.
create function app_private.sync_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status
     and (new.completed_at is null) <> (old.completed_at is null) then
    new.status := case when new.completed_at is null then 'todo' else 'done' end;
  elsif tg_op = 'INSERT' and new.completed_at is not null then
    new.status := 'done';
  end if;
  new.completed_at := case when new.status = 'done' then coalesce(new.completed_at, now()) end;
  return new;
end $$;

-- Quando o registro principal muda de visibilidade ou de dono, os itens acompanham.
create function app_private.cascade_visibility() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f record;
begin
  for f in select name, parent_col from app_private.record_tables where parent_table = tg_table_name loop
    execute format($q$
      update public.%I set owner_id = $1, household_id = $2,
        assigned_to = case when $3 then null else assigned_to end,
        visibility = case when $3 then 'private' when assigned_to is null then 'shared' else 'shared_assigned' end::public.visibility
      where %I = $4 and (owner_id is distinct from $1 or household_id is distinct from $2)
    $q$, f.name, f.parent_col) using new.owner_id, new.household_id, new.visibility = 'private', new.id;
  end loop;
  return null;
end $$;

-- Histórico: só do que é compartilhado. Ao compartilhar algo antes privado, o passado não é revelado.
create function app_private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta constant text[] := array['id', 'owner_id', 'household_id', 'created_by', 'created_at', 'updated_by', 'updated_at', 'completed_by'];
  a jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - meta end;
  d jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - meta end;
  era uuid := case when tg_op <> 'INSERT' then old.household_id end;
  agora uuid := case when tg_op <> 'DELETE' then new.household_id end;
  acao text;
  mudou jsonb := '{}';
  ref jsonb;
begin
  if era is null and agora is null then return null; end if;
  if tg_op = 'DELETE' then acao := 'deleted'; mudou := a;
  elsif tg_op = 'INSERT' then acao := 'created';
  elsif era is null then acao := 'shared';
  elsif agora is null then acao := 'unshared';
  else
    select coalesce(jsonb_object_agg(k.key, jsonb_build_object('de', a -> k.key, 'para', k.value)), '{}') into mudou
      from jsonb_each(d) k where k.value is distinct from a -> k.key;
    if mudou = '{}' then return null; end if;
    acao := case
      when old.completed_at is null and new.completed_at is not null then 'completed'
      when old.completed_at is not null and new.completed_at is null then 'reopened'
      else 'updated' end;
  end if;
  -- Em "unshared" vale o que o par já via, nunca o texto novo.
  ref := case when acao in ('deleted', 'unshared') then a else d end;
  insert into public.audit_logs (household_id, table_name, record_id, label, action, actor_id, changes)
  values (coalesce(era, agora), tg_table_name, case when tg_op = 'DELETE' then old.id else new.id end,
    left(coalesce(ref ->> 'title', ref ->> 'name', ref ->> 'description', ref ->> 'destination'), 120),
    acao, (select id from public.profiles where id = auth.uid()), mudou);
  return null;
end $$;

-- Aplica o padrão a uma tabela: chaves, índices, gatilhos, permissões e RLS.
create function app_private.setup_record_table(t text, p_parent text default null, p_refs text[] default '{}')
returns void language plpgsql set search_path = '' as $$
declare
  pcol text := coalesce(split_part(p_parent, ':', 1), '');
  ptab text := coalesce(split_part(p_parent, ':', 2), '');
  r text; args text;
  regra constant text := $r$(
    (visibility = 'private' and owner_id = (select auth.uid()))
    or (visibility <> 'private' and household_id = (select app_private.my_household()))
  )$r$;
begin
  insert into app_private.record_tables values (t, nullif(pcol, ''), nullif(ptab, ''));
  execute format($q$alter table public.%I
    add foreign key (owner_id) references public.profiles (id) on delete cascade,
    add foreign key (household_id) references public.households (id),
    add foreign key (assigned_to) references public.profiles (id),
    add foreign key (created_by) references public.profiles (id) on delete set null,
    add foreign key (updated_by) references public.profiles (id) on delete set null,
    add foreign key (completed_by) references public.profiles (id) on delete set null$q$, t);
  execute format('create index on public.%I (owner_id)', t);
  execute format('create index on public.%I (household_id) where household_id is not null', t);
  execute format('create index on public.%I (assigned_to) where assigned_to is not null', t);
  if pcol <> '' then
    execute format('alter table public.%I add foreign key (%I) references public.%I (id) on delete cascade', t, pcol, ptab);
    execute format('create index on public.%I (%I)', t, pcol);
  end if;
  args := format('%L, %L', pcol, ptab);
  foreach r in array p_refs loop
    execute format('alter table public.%I add foreign key (%I) references public.%I (id) on delete set null',
      t, split_part(r, ':', 1), split_part(r, ':', 2));
    execute format('create index on public.%I (%I)', t, split_part(r, ':', 1));
    args := args || format(', %L', r);
  end loop;
  execute format('create trigger b_stamp before insert or update on public.%I for each row execute function app_private.stamp(%s)', t, args);
  execute format('create trigger c_cascade after update on public.%I for each row when (old.owner_id is distinct from new.owner_id or old.household_id is distinct from new.household_id) execute function app_private.cascade_visibility()', t);
  execute format('create trigger d_audit after insert or update or delete on public.%I for each row execute function app_private.audit()', t);
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  execute format('create policy ver on public.%I for select to authenticated using %s', t, regra);
  execute format('create policy criar on public.%I for insert to authenticated with check %s', t, regra);
  execute format('create policy editar on public.%I for update to authenticated using %s with check %s', t, regra, regra);
  execute format('create policy excluir on public.%I for delete to authenticated using %s', t, regra);
end $$;
