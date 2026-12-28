-- LifeOS · Fase 3: repetição de compromissos e tarefas.

create function app_private.valid_rule(r text) returns boolean
language sql immutable set search_path = '' as $$
  select r ~ '^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;INTERVAL=[1-9][0-9]?)?(;BYDAY=(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA))*)?(;UNTIL=[0-9]{8})?$'
$$;
revoke execute on function app_private.valid_rule(text) from public;
grant execute on function app_private.valid_rule(text) to authenticated, service_role;
grant usage on schema app_private to service_role;

alter table public.events
  add column excluded_dates date[] not null default '{}',
  add constraint regra_valida check (recurrence_rule is null or app_private.valid_rule(recurrence_rule));
alter table public.tasks
  add column repeated_from uuid references public.tasks (id) on delete set null,
  add constraint regra_valida check (recurrence_rule is null or (app_private.valid_rule(recurrence_rule) and due_date is not null and parent_id is null));
-- Cada tarefa concluída gera no máximo uma próxima, mesmo com toques repetidos.
create unique index on public.tasks (repeated_from) where repeated_from is not null;

-- A mesma regra da RLS, para funções que precisam preservar a autoria original.
create function app_private.can_access(p_owner uuid, p_household uuid, p_visibility public.visibility) returns boolean
language sql stable set search_path = '' as $$
  select case when p_visibility = 'private' then p_owner = auth.uid() else p_household = app_private.my_household() end
$$;
revoke execute on function app_private.can_access(uuid, uuid, public.visibility) from public;

-- Conclui e, se a tarefa se repete, cria a próxima na data calculada por src/domain/recorrencia.ts.
create function public.complete_task(p_id uuid, p_next date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.tasks; nova uuid;
begin
  select * into t from public.tasks where id = p_id for update;
  if not found or uid is null or app_private.can_access(t.owner_id, t.household_id, t.visibility) is not true then
    raise exception 'Tarefa não encontrada.';
  end if;
  if t.completed_at is not null then return null; end if;
  update public.tasks set status = 'done', completed_at = now(), completed_by = uid, updated_by = uid, updated_at = now() where id = p_id;
  if p_next is null or t.recurrence_rule is null or p_next <= t.due_date
     or exists (select 1 from public.tasks where repeated_from = p_id) then return null; end if;
  insert into public.tasks (owner_id, household_id, visibility, assigned_to, created_by, title, description, category, room,
      due_date, due_time, priority, recurrence_rule, position, trip_id, repeated_from)
    values (t.owner_id, t.household_id, t.visibility, t.assigned_to, t.created_by, t.title, t.description, t.category, t.room,
      p_next, t.due_time, t.priority, t.recurrence_rule, t.position, t.trip_id, p_id)
    returning id into nova;
  insert into public.tasks (owner_id, household_id, visibility, assigned_to, created_by, parent_id, title, description, priority, position)
    select owner_id, household_id, visibility, assigned_to, created_by, nova, title, description, priority, position
    from public.tasks where parent_id = p_id;
  return nova;
end $$;

-- Desfazer uma conclusão também desfaz a próxima, se ninguém mexeu nela.
create function public.reopen_task(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.tasks;
begin
  select * into t from public.tasks where id = p_id for update;
  if not found or uid is null or app_private.can_access(t.owner_id, t.household_id, t.visibility) is not true then
    raise exception 'Tarefa não encontrada.';
  end if;
  if t.completed_at is null then return; end if;
  update public.tasks set status = 'todo', completed_at = null, completed_by = null, updated_by = uid, updated_at = now() where id = p_id;
  delete from public.tasks n where n.repeated_from = p_id and n.updated_by is null and n.completed_at is null
    and not exists (select 1 from public.tasks f where f.parent_id = n.id and (f.updated_by is not null or f.completed_at is not null));
end $$;

-- Separa um dia da série: tira a data da repetição e devolve um compromisso avulso igual, com o mesmo autor.
create function public.detach_event(p_id uuid, p_day date, p_updated_at timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); e public.events; novo uuid; inicio timestamptz;
begin
  select * into e from public.events where id = p_id for update;
  if not found or uid is null or app_private.can_access(e.owner_id, e.household_id, e.visibility) is not true then
    raise exception 'Compromisso não encontrado.';
  end if;
  if e.recurrence_rule is null or p_day = any (e.excluded_dates) then raise exception 'Este dia não faz parte da repetição.'; end if;
  if e.updated_at <> p_updated_at then raise exception 'Este compromisso mudou em outro aparelho. Veja a versão atual antes de salvar.'; end if;
  update public.events set excluded_dates = excluded_dates || p_day, updated_by = uid, updated_at = now() where id = p_id;
  inicio := (p_day + (e.starts_at at time zone e.timezone)::time) at time zone e.timezone;
  insert into public.events (owner_id, household_id, visibility, assigned_to, created_by, updated_by, title, description, location, category,
      starts_at, ends_at, all_day, timezone, reminder_minutes, trip_id, pet_id)
    values (e.owner_id, e.household_id, e.visibility, e.assigned_to, e.created_by, uid, e.title, e.description, e.location, e.category,
      inicio, (((e.ends_at at time zone e.timezone) - (e.starts_at at time zone e.timezone)) + (inicio at time zone e.timezone)) at time zone e.timezone,
      e.all_day, e.timezone, e.reminder_minutes, e.trip_id, e.pet_id)
    returning id into novo;
  return novo;
end $$;

revoke execute on function public.complete_task(uuid, date), public.reopen_task(uuid), public.detach_event(uuid, date, timestamptz) from public, anon;
grant execute on function public.complete_task(uuid, date), public.reopen_task(uuid), public.detach_event(uuid, date, timestamptz) to authenticated;
