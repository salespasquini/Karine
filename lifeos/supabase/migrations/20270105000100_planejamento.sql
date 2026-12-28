-- LifeOS · Fase 8: planejamento. Uma proposta não altera nada até a pessoa aprovar, item por item.

alter table public.user_preferences
  add column day_start time not null default '08:00', add column day_end time not null default '22:00',
  add column focus_minutes int not null default 120 check (focus_minutes between 15 and 720),
  add constraint dia_valido check (day_end > day_start);
grant update (day_start, day_end, focus_minutes) on public.user_preferences to authenticated;

-- Bloco reservado na agenda para fazer uma tarefa. Evita propor duas vezes a mesma coisa.
alter table public.events add column task_id uuid references public.tasks (id) on delete set null;
create index on public.events (task_id) where task_id is not null;
drop trigger b_stamp on public.events;
create trigger b_stamp before insert or update on public.events for each row execute function app_private.stamp('', '', 'trip_id:trips', 'pet_id:pets', 'task_id:tasks');

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('day', 'week', 'reorganize', 'study', 'home', 'trip')),
  title text not null check (btrim(title) <> ''),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 200),
  notes jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending', 'applied', 'discarded')),
  applied_count int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days');
create index on public.plans (user_id, created_at desc);
create trigger touch before update on public.plans for each row execute function app_private.touch();
alter table public.plans enable row level security;
revoke all on public.plans from anon, authenticated;
grant select, insert, update, delete on public.plans to authenticated;
create policy proprio on public.plans for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter publication supabase_realtime add table public.plans;

create function app_private.plan_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.kind, new.items, new.user_id, new.expires_at) is distinct from (old.kind, old.items, old.user_id, old.expires_at) then raise exception 'Uma proposta não pode ser trocada.'; end if;
  if old.status <> 'pending' then raise exception 'Esta proposta já foi respondida.'; end if;
  return new;
end $$;
create trigger guard before update on public.plans for each row execute function app_private.plan_guard();
revoke execute on function app_private.plan_guard() from public;

-- Aplica os itens escolhidos, todos ou nenhum. Roda com as permissões da pessoa: RLS, autoria e histórico valem aqui.
create function public.apply_plan(p_id uuid, p_items int[]) returns int
language plpgsql set search_path = '' as $$
declare p public.plans; i jsonb; n int := 0; k int; achou int;
begin
  select * into p from public.plans where id = p_id for update;
  if not found or auth.uid() is null then raise exception 'Proposta não encontrada.'; end if;
  if p.status <> 'pending' then raise exception 'Esta proposta já foi respondida.'; end if;
  if p.expires_at < now() then raise exception 'Esta proposta venceu. Monte outra.'; end if;
  if coalesce(cardinality(p_items), 0) = 0 then raise exception 'Escolha ao menos um item.'; end if;
  foreach k in array array(select distinct x from unnest(p_items) x order by x) loop
    i := p.items -> k;
    if k < 0 or i is null then raise exception 'Item desconhecido na proposta.'; end if;
    case i ->> 'tipo'
      when 'evento' then
        insert into public.events (title, starts_at, ends_at, category, timezone, task_id)
          values (i ->> 'titulo', (i ->> 'inicio')::timestamptz, (i ->> 'fim')::timestamptz, i ->> 'categoria',
            (select timezone from public.user_preferences where user_id = auth.uid()), (i ->> 'tarefa_id')::uuid);
      when 'estudo' then
        insert into public.study_sessions (subject_id, starts_at, duration_minutes, topic, is_review)
          values ((i ->> 'disciplina_id')::uuid, (i ->> 'inicio')::timestamptz, (i ->> 'minutos')::int, i ->> 'assunto', coalesce((i ->> 'revisao')::boolean, false));
      when 'tarefa' then
        insert into public.tasks (title, due_date, room, priority, visibility, trip_id)
          values (i ->> 'titulo', (i ->> 'dia')::date, i ->> 'comodo', 'medium', coalesce(i ->> 'visibility', 'private')::public.visibility, (i ->> 'viagem_id')::uuid);
      when 'mala' then
        insert into public.trip_items (trip_id, kind, title) values ((i ->> 'viagem_id')::uuid, i ->> 'grupo', i ->> 'titulo');
      when 'mover' then
        update public.events set starts_at = (i ->> 'inicio')::timestamptz, ends_at = (i ->> 'fim')::timestamptz
          where id = (i ->> 'id')::uuid and updated_at = (i ->> 'updated_at')::timestamptz;
        get diagnostics achou = row_count;
        if achou = 0 then raise exception '“%” mudou depois da proposta. Monte outra.', i ->> 'titulo'; end if;
      when 'prazo' then
        update public.tasks set due_date = (i ->> 'dia')::date
          where id = (i ->> 'id')::uuid and updated_at = (i ->> 'updated_at')::timestamptz and completed_at is null;
        get diagnostics achou = row_count;
        if achou = 0 then raise exception '“%” mudou depois da proposta. Monte outra.', i ->> 'titulo'; end if;
      else raise exception 'Item desconhecido na proposta.';
    end case;
    n := n + 1;
  end loop;
  update public.plans set status = 'applied', applied_count = n where id = p_id;
  return n;
end $$;
revoke execute on function public.apply_plan(uuid, int[]) from public, anon;
grant execute on function public.apply_plan(uuid, int[]) to authenticated;

create or replace function public.export_my_data() returns jsonb
language plpgsql stable set search_path = '' as $$
declare t text; linhas jsonb; registros jsonb := '{}'; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Entre na sua conta.'; end if;
  for t in select name from app_private.record_tables order by name loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), ''[]'') from public.%I x', t) into linhas;
    registros := registros || jsonb_build_object(t, linhas);
  end loop;
  return jsonb_build_object(
    'formato', 'lifeos-1',
    'exportado_em', now(),
    'perfil', (select to_jsonb(p) from public.profiles p where p.id = uid),
    'preferencias', (select to_jsonb(p) from public.user_preferences p where p.user_id = uid),
    'pessoas', (select jsonb_object_agg(p.id, p.display_name) from public.profiles p),
    'espaco', (select to_jsonb(h) from public.households h),
    'registros', registros,
    'historico', (select coalesce(jsonb_agg(to_jsonb(a) order by a.id), '[]') from public.audit_logs a),
    'conversas', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]') from public.ai_conversations c),
    'mensagens', (select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at), '[]') from public.ai_messages m),
    'acoes_da_assistente', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from public.assistant_actions x),
    'propostas', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from public.plans x),
    'notificacoes', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at), '[]') from public.notifications n)
  );
end $$;
