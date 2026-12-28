-- LifeOS · Fase 6: conteúdos de estudo, itens de viagem, cuidados que se repetem e a visão única de prazos.

create table public.study_topics (like app_private.record_base including all,
  subject_id uuid not null, title text not null check (btrim(title) <> ''), notes text,
  due_on date, review_on date, review_count smallint not null default 0 check (review_count >= 0));
select app_private.setup_record_table('study_topics', 'subject_id:subjects');

create table public.trip_items (like app_private.record_base including all,
  trip_id uuid not null,
  kind text not null check (kind in ('booking', 'itinerary', 'document', 'packing')),
  title text not null check (btrim(title) <> ''), starts_at timestamptz, location text, details text,
  amount_cents bigint not null default 0 check (amount_cents >= 0));
select app_private.setup_record_table('trip_items', 'trip_id:trips');

alter publication supabase_realtime add table public.study_topics;
alter publication supabase_realtime add table public.trip_items;

alter table public.pet_care_records
  add column repeated_from uuid references public.pet_care_records (id) on delete set null,
  add constraint regra_valida check (recurrence_rule is null or (app_private.valid_rule(recurrence_rule) and due_at is not null));
create unique index on public.pet_care_records (repeated_from) where repeated_from is not null;

-- Registra o cuidado e, se ele se repete, cria o próximo na data calculada pelo aplicativo.
create function public.complete_pet_care(p_id uuid, p_next timestamptz default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.pet_care_records; nova uuid;
begin
  select * into t from public.pet_care_records where id = p_id for update;
  if not found or uid is null or app_private.can_access(t.owner_id, t.household_id, t.visibility) is not true then
    raise exception 'Cuidado não encontrado.';
  end if;
  if t.completed_at is not null then return null; end if;
  update public.pet_care_records set completed_at = now(), completed_by = uid, updated_by = uid, updated_at = now() where id = p_id;
  if p_next is null or t.recurrence_rule is null or p_next <= t.due_at
     or exists (select 1 from public.pet_care_records where repeated_from = p_id) then return null; end if;
  insert into public.pet_care_records (owner_id, household_id, visibility, assigned_to, created_by, pet_id, kind, title, due_at, recurrence_rule, dosage, notes, repeated_from)
    values (t.owner_id, t.household_id, t.visibility, t.assigned_to, t.created_by, t.pet_id, t.kind, t.title, p_next, t.recurrence_rule, t.dosage, t.notes, p_id)
    returning id into nova;
  return nova;
end $$;
create function public.reopen_pet_care(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.pet_care_records;
begin
  select * into t from public.pet_care_records where id = p_id for update;
  if not found or uid is null or app_private.can_access(t.owner_id, t.household_id, t.visibility) is not true then
    raise exception 'Cuidado não encontrado.';
  end if;
  if t.completed_at is null then return; end if;
  update public.pet_care_records set completed_at = null, completed_by = null, updated_by = uid, updated_at = now() where id = p_id;
  delete from public.pet_care_records n where n.repeated_from = p_id and n.updated_by is null and n.completed_at is null;
end $$;

-- Tudo o que tem data nos módulos, em uma lista só. Roda com as permissões de quem pede: a RLS decide o que entra.
create function public.day_items(p_from date, p_to date, p_tz text default 'America/Sao_Paulo')
returns table (kind text, record_table text, record_id uuid, title text, day date, at timestamptz,
  visibility public.visibility, assigned_to uuid, owner_id uuid, created_by uuid)
language sql stable security invoker set search_path = '' as $$
  with j as (select (p_from::timestamp at time zone p_tz) as de, ((p_to + 1)::timestamp at time zone p_tz) as ate),
  itens as (
    select e.kind, 'exams' as t, e.id, e.title || ' de ' || s.name as titulo, null::date as dia, e.scheduled_at as at, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.exams e join public.subjects s on s.id = e.subject_id, j where e.completed_at is null and e.scheduled_at >= j.de and e.scheduled_at < j.ate
    union all
    select 'study', 'study_sessions', e.id, 'Estudar ' || s.name || coalesce(': ' || e.topic, ''), null, e.starts_at, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.study_sessions e join public.subjects s on s.id = e.subject_id, j where e.completed_at is null and e.starts_at >= j.de and e.starts_at < j.ate
    union all
    select 'review', 'study_topics', e.id, 'Revisar ' || e.title || ' (' || s.name || ')', e.review_on, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.study_topics e join public.subjects s on s.id = e.subject_id where e.review_on between p_from and p_to
    union all
    select 'topic', 'study_topics', e.id, e.title || ' (' || s.name || ')', e.due_on, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.study_topics e join public.subjects s on s.id = e.subject_id where e.completed_at is null and e.due_on between p_from and p_to
    union all
    select 'pet_care', 'pet_care_records', e.id, e.title || ' (' || p.name || ')', null, e.due_at, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.pet_care_records e join public.pets p on p.id = e.pet_id, j where e.completed_at is null and e.due_at >= j.de and e.due_at < j.ate
    union all
    select 'trip_start', 'trips', e.id, 'Viagem para ' || e.destination, e.starts_on, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.trips e where e.starts_on between p_from and p_to
    union all
    select 'trip_end', 'trips', e.id, 'Volta de ' || e.destination, e.ends_on, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.trips e where e.ends_on between p_from and p_to and e.ends_on <> e.starts_on
    union all
    select 'trip_item', 'trip_items', e.id, e.title || ' (' || t.destination || ')', null, e.starts_at, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.trip_items e join public.trips t on t.id = e.trip_id, j where e.completed_at is null and e.starts_at >= j.de and e.starts_at < j.ate
    union all
    select 'goal', 'goals', e.id, 'Prazo da meta ' || e.title, e.due_on, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.goals e where e.completed_at is null and e.due_on between p_from and p_to
    union all
    select 'project', 'projects', e.id, 'Prazo do projeto ' || e.name, e.due_on, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.projects e where e.completed_at is null and e.due_on between p_from and p_to
    union all
    select 'project_task', 'project_tasks', e.id, e.title || ' (' || p.name || ')', e.due_date, null, e.visibility, e.assigned_to, e.owner_id, e.created_by
      from public.project_tasks e join public.projects p on p.id = e.project_id where e.completed_at is null and p.completed_at is null and e.due_date between p_from and p_to
  )
  select i.kind, i.t, i.id, i.titulo, coalesce(i.dia, (i.at at time zone p_tz)::date), i.at, i.visibility, i.assigned_to, i.owner_id, i.created_by
  from itens i order by 5, i.at nulls first, i.titulo
$$;
revoke execute on function public.complete_pet_care(uuid, timestamptz), public.reopen_pet_care(uuid), public.day_items(date, date, text) from public, anon;
grant execute on function public.complete_pet_care(uuid, timestamptz), public.reopen_pet_care(uuid), public.day_items(date, date, text) to authenticated;
