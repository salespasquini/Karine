-- LifeOS · Fase 9: avisos. Lembretes com hora são agendados no próprio aparelho; o que o par fez chega por push.
create extension if not exists pg_net;

alter table public.user_preferences
  add column notification_settings jsonb not null default '{}' check (jsonb_typeof(notification_settings) = 'object'),
  add column notify_at time not null default '09:00';
grant update (notification_settings, notify_at) on public.user_preferences to authenticated;

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  created_at timestamptz not null default now(), seen_at timestamptz not null default now());
create index on public.devices (user_id);
alter table public.devices enable row level security;
revoke all on public.devices from anon, authenticated;
grant select, delete on public.devices to authenticated;
create policy proprio on public.devices for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Um aparelho avisa uma pessoa só: quem entrou por último nele.
create function public.register_device(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  insert into public.devices (user_id, token) values (auth.uid(), p_token)
    on conflict (token) do update set user_id = excluded.user_id, seen_at = now();
end $$;
revoke execute on function public.register_device(text) from public, anon;
grant execute on function public.register_device(text) to authenticated;

alter table public.notifications add column actor_id uuid references public.profiles (id) on delete set null,
  add column assigned_to uuid references public.profiles (id) on delete set null;
-- Só o servidor cria avisos; a pessoa lê, marca como lido e apaga.
revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

create table app_private.settings (key text primary key, value text not null);
insert into app_private.settings values ('push_url', 'https://exp.host/--/api/v2/push/send');

-- Conta ao par o que mudou no espaço dos dois. Nasce do histórico, que só registra o que é compartilhado.
create function app_private.notify_partner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  nomes constant jsonb := '{"events":"um compromisso","tasks":"uma tarefa","transactions":"um lançamento","goals":"uma meta","habits":"um hábito","shopping_lists":"uma lista de compras","exams":"uma prova ou entrega","study_sessions":"uma sessão de estudo","pet_care_records":"um cuidado do pet","trips":"uma viagem","projects":"um projeto","project_tasks":"uma tarefa de projeto","notes":"uma anotação"}';
  coisa text := nomes ->> new.table_name;
  linha jsonb; destino uuid; autor text; verbo text; titulo text; resp uuid; quem text; de uuid;
begin
  if coisa is null or new.actor_id is null or new.action not in ('created', 'shared', 'completed', 'deleted', 'updated') then return null; end if;
  if new.action <> 'deleted' then
    execute format('select to_jsonb(x) from public.%I x where id = $1', new.table_name) into linha using new.record_id;
    if linha is null then return null; end if;
    -- Etapa de tarefa e próxima repetição não são novidade.
    if new.action = 'created' and (linha ->> 'parent_id' is not null or linha ->> 'repeated_from' is not null) then return null; end if;
    resp := (linha ->> 'assigned_to')::uuid;
  end if;
  select split_part(btrim(display_name), ' ', 1) into autor from public.profiles where id = new.actor_id;
  for destino in select user_id from public.household_members where household_id = new.household_id and user_id <> new.actor_id loop
    verbo := case new.action when 'created' then 'criou' when 'shared' then 'compartilhou' when 'deleted' then 'excluiu'
      when 'completed' then case when new.table_name = 'transactions' then 'deu baixa em' else 'concluiu' end end;
    titulo := autor || ' ' || verbo || ' ' || coisa;
    if new.action = 'updated' then
      if new.changes ? 'assigned_to' and resp = destino then titulo := autor || ' passou ' || coisa || ' para você';
      elsif new.changes ?| array['starts_at', 'due_date', 'due_on', 'scheduled_at', 'due_at', 'starts_on'] then titulo := autor || ' mudou a data de ' || coisa;
      else continue; end if;
    end if;
    de := (linha ->> 'created_by')::uuid;
    quem := concat_ws(' · ', case when de is not null and de <> new.actor_id then 'Criado por ' || (select split_part(btrim(display_name), ' ', 1) from public.profiles where id = de) end,
      case when resp is not null then 'Responsável: ' || (select split_part(btrim(display_name), ' ', 1) from public.profiles where id = resp) when new.action <> 'deleted' then 'Sem responsável' end);
    insert into public.notifications (user_id, kind, title, body, record_table, record_id, actor_id, assigned_to)
      values (destino, new.action, titulo, concat_ws(E'\n', new.label, nullif(quem, '')), new.table_name, new.record_id, new.actor_id, resp);
  end loop;
  return null;
-- Um aviso que falha nunca pode impedir a pessoa de salvar.
exception when others then raise warning 'aviso: %', sqlerrm; return null;
end $$;
create trigger e_notify after insert on public.audit_logs for each row execute function app_private.notify_partner();

-- Push pelo serviço da Expo. O pg_net envia depois do commit, fora da transação.
create function app_private.push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare corpo jsonb;
begin
  if (select notification_settings ->> 'casal' from public.user_preferences where user_id = new.user_id) = 'false' then return null; end if;
  -- Muitas mudanças de uma vez (aprovar um plano, por exemplo) não viram uma rajada; todas ficam na lista do app.
  if (select count(*) from public.notifications where user_id = new.user_id and sent_at > now() - interval '1 minute') >= 3 then return null; end if;
  select jsonb_agg(jsonb_build_object('to', token, 'title', new.title, 'body', new.body, 'sound', 'default', 'data', jsonb_build_object('tabela', new.record_table, 'id', new.record_id))) into corpo
    from public.devices where user_id = new.user_id and seen_at > now() - interval '90 days';
  if corpo is null then return null; end if;
  perform net.http_post(url := (select value from app_private.settings where key = 'push_url'), body := corpo, headers := '{"Content-Type": "application/json"}');
  update public.notifications set sent_at = clock_timestamp() where id = new.id;
  return null;
exception when others then raise warning 'push: %', sqlerrm; return null;
end $$;
create trigger push after insert on public.notifications for each row execute function app_private.push();
revoke execute on function app_private.notify_partner(), app_private.push() from public;
