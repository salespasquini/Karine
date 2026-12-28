-- LifeOS · Avisos sem conta da Apple: o LifeOS na Tela de Início do iPhone recebe push da própria web (padrão aberto, gratuito).
-- O banco decide o que enviar e quando; a função `avisar` só cifra, assina e entrega. Nenhum segredo é digitado por ninguém.
create extension if not exists pg_cron;

alter table public.devices drop constraint devices_token_check;
alter table public.devices add column p256dh text, add column auth text,
  add constraint devices_token_check check (
    (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$' and p256dh is null and auth is null)
    or (p256dh is not null and auth is not null and token ~ '^https?://' and char_length(token) < 1000 and p256dh ~ '^[A-Za-z0-9_-]{87}$' and auth ~ '^[A-Za-z0-9_-]{22}$'));

-- Só os serviços de push dos navegadores. Sem isto, o servidor poderia ser usado para chamar qualquer endereço.
insert into app_private.settings values ('push_hosts', '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/');

create function public.register_web_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if p_endpoint !~ (select value from app_private.settings where key = 'push_hosts') then raise exception 'Este navegador não é aceito para avisos.'; end if;
  insert into public.devices (user_id, token, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (token) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, seen_at = now();
end $$;

-- Lembretes com hora: o aplicativo calcula os próximos 14 dias e deixa aqui; o banco envia na hora certa, com o app fechado.
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  key text not null check (char_length(key) <= 200), send_at timestamptz not null,
  title text not null check (char_length(title) <= 300), body text check (char_length(body) <= 600), record_table text, record_id uuid,
  unique (user_id, key));
create index on public.reminders (send_at);
alter table public.reminders enable row level security;
revoke all on public.reminders from anon, authenticated;
grant select, delete on public.reminders to authenticated;
create policy proprio on public.reminders for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.set_reminders(p_items jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 300 then raise exception 'Lista de lembretes inválida.'; end if;
  perform pg_advisory_xact_lock(hashtext('lembretes' || auth.uid()));
  -- O que já está na hora de sair não é apagado por uma atualização de última hora.
  delete from public.reminders where user_id = auth.uid() and send_at > now();
  insert into public.reminders (user_id, key, send_at, title, body, record_table, record_id)
    select auth.uid(), left(x ->> 'key', 200), (x ->> 'send_at')::timestamptz, left(x ->> 'title', 300), left(x ->> 'body', 600), x ->> 'record_table', (x ->> 'record_id')::uuid
    from jsonb_array_elements(p_items) x where (x ->> 'send_at')::timestamptz > now()
    on conflict (user_id, key) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Um bilhete vale uma retirada. Quem o tem busca a mensagem e a chave de assinatura; só a função recebe bilhetes.
create table app_private.push_tickets (
  hash text primary key, user_id uuid not null references public.profiles (id) on delete cascade, payload jsonb not null, created_at timestamptz not null default now(), taken_at timestamptz);

create function app_private.push_web(p_user uuid, p_title text, p_body text, p_table text, p_record uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare url text; bilhete text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  select value into url from app_private.settings where key = 'functions_url';
  if url is null or not exists (select 1 from public.devices where user_id = p_user and p256dh is not null) then return; end if;
  insert into app_private.push_tickets (hash, user_id, payload) values (encode(extensions.digest(bilhete, 'sha256'), 'hex'), p_user,
    jsonb_build_object('titulo', p_title, 'corpo', p_body, 'tabela', p_table, 'id', p_record));
  perform net.http_post(url := url || '/functions/v1/avisar', body := jsonb_build_object('bilhete', bilhete), headers := '{"Content-Type": "application/json"}');
end $$;

create function public.push_take(p_ticket text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t app_private.push_tickets;
begin
  update app_private.push_tickets set taken_at = now() where hash = encode(extensions.digest(coalesce(p_ticket, ''), 'sha256'), 'hex') and taken_at is null and created_at > now() - interval '10 minutes' returning * into t;
  if t.hash is null then raise exception 'Bilhete inválido.' using errcode = 'P0001'; end if;
  return jsonb_build_object('mensagem', t.payload, 'chave', (select value::jsonb from app_private.settings where key = 'vapid'),
    'aparelhos', (select coalesce(jsonb_agg(jsonb_build_object('endereco', token, 'p256dh', p256dh, 'auth', auth)), '[]') from public.devices where user_id = t.user_id and p256dh is not null));
end $$;
-- O serviço de push avisou que o aparelho não existe mais.
create function public.push_gone(p_ticket text, p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.devices d using app_private.push_tickets t where t.hash = encode(extensions.digest(coalesce(p_ticket, ''), 'sha256'), 'hex') and t.created_at > now() - interval '10 minutes' and d.user_id = t.user_id and d.token = p_endpoint
$$;

-- Primeira pessoa a ligar os avisos: a função cria o par de chaves e diz em que endereço ela mesma atende. Depois disso nada troca sozinho.
create function public.push_setup(p_url text, p_key jsonb) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if app_private.my_household() is null and not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Entre na sua conta.'; end if;
  if p_url !~ '^https://[a-z0-9-]+\.supabase\.co$' and p_url !~ '^http://host\.docker\.internal:\d+$' then raise exception 'Endereço inválido.'; end if;
  if p_key ->> 'kty' is distinct from 'EC' or p_key ->> 'crv' is distinct from 'P-256' or p_key ->> 'd' is null then raise exception 'Chave inválida.'; end if;
  insert into app_private.settings values ('functions_url', p_url), ('vapid', p_key::text) on conflict (key) do nothing;
  return public.push_public_key();
end $$;
create function public.push_public_key() returns text
language sql stable security definer set search_path = '' as $$
  select value::jsonb ->> 'publica' from app_private.settings where key = 'vapid'
$$;

revoke execute on function public.register_web_device(text, text, text), public.set_reminders(jsonb), public.push_take(text), public.push_gone(text, text), public.push_setup(text, jsonb), public.push_public_key(), app_private.push_web(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.register_web_device(text, text, text), public.set_reminders(jsonb), public.push_setup(text, jsonb), public.push_public_key() to authenticated;
grant execute on function public.push_take(text), public.push_gone(text, text) to anon;

-- O que o par fez: agora também para a web.
create or replace function app_private.push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare corpo jsonb;
begin
  if (select notification_settings ->> 'casal' from public.user_preferences where user_id = new.user_id) = 'false' then return null; end if;
  -- Muitas mudanças de uma vez (aprovar um plano, por exemplo) não viram uma rajada; todas ficam na lista do app.
  if (select count(*) from public.notifications where user_id = new.user_id and sent_at > now() - interval '1 minute') >= 3 then return null; end if;
  if not exists (select 1 from public.devices where user_id = new.user_id and seen_at > now() - interval '90 days') then return null; end if;
  select jsonb_agg(jsonb_build_object('to', token, 'title', new.title, 'body', new.body, 'sound', 'default', 'data', jsonb_build_object('tabela', new.record_table, 'id', new.record_id))) into corpo
    from public.devices where user_id = new.user_id and p256dh is null and seen_at > now() - interval '90 days';
  if corpo is not null then
    perform net.http_post(url := (select value from app_private.settings where key = 'push_url'), body := corpo, headers := '{"Content-Type": "application/json"}');
  end if;
  perform app_private.push_web(new.user_id, new.title, new.body, new.record_table, new.record_id);
  update public.notifications set sent_at = clock_timestamp() where id = new.id;
  return null;
exception when others then raise warning 'push: %', sqlerrm; return null;
end $$;

create function app_private.send_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reminders;
begin
  for r in delete from public.reminders where send_at <= now() returning * loop
    -- Banco pausado ou parado por muito tempo: lembrete velho não chega atrasado.
    if r.send_at > now() - interval '30 minutes' then perform app_private.push_web(r.user_id, r.title, r.body, r.record_table, r.record_id); end if;
  end loop;
  delete from app_private.push_tickets where created_at < now() - interval '1 hour';
end $$;
revoke execute on function app_private.send_reminders() from public;
select cron.schedule('lifeos-lembretes', '* * * * *', 'select app_private.send_reminders()');
-- O agendador anota cada execução; sem limpeza isso ocuparia o plano gratuito à toa.
select cron.schedule('lifeos-limpeza', '17 4 * * *', $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
