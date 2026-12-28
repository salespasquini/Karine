-- LifeOS · contas, perfis, Nosso Espaço e convites.
-- Regra central: no máximo duas contas. A primeira é livre; a segunda só entra com convite.

create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;
-- Função nova não é executável por ninguém até receber grant explícito.
-- (O EXECUTE padrão do PostgreSQL para PUBLIC só sai com revoke por função; ver a última migration.)
alter default privileges in schema public revoke execute on functions from anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  accent text not null default 'lavanda' check (accent in ('lavanda', 'salvia', 'rosa', 'grafite')),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Preferências são só do dono; por isso ficam fora de profiles, que o par enxerga.
create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  assistant_name text not null default 'Lia' check (char_length(btrim(assistant_name)) between 1 and 30),
  assistant_tone text not null default 'natural' check (assistant_tone in ('natural', 'objetiva', 'acolhedora')),
  timezone text not null default 'America/Sao_Paulo',
  home_cards jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nosso Espaço' check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  email text not null check (email = lower(email)),
  code_hash text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz
);
create index on public.invitations (household_id);

-- ---------- apoio às políticas ----------
create function app_private.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid())
$$;

create function app_private.is_member(p_household uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members where household_id = p_household and user_id = p_user)
$$;
grant execute on function app_private.my_household(), app_private.is_member(uuid, uuid) to authenticated;

create function app_private.invite_hash(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;

create function app_private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function app_private.touch();
create trigger touch before update on public.user_preferences for each row execute function app_private.touch();

-- ---------- porta de entrada: quem pode criar conta ----------
create function app_private.guard_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare total int;
begin
  perform pg_advisory_xact_lock(72015001);
  if coalesce(new.email, '') = '' or coalesce(new.is_anonymous, false) then
    raise exception 'LifeOS: conta precisa de e-mail';
  end if;
  select count(*) into total from auth.users;
  if total = 0 then return new; end if;
  if total >= 2 then raise exception 'LifeOS: as duas contas já existem'; end if;
  if not exists (
    select 1 from public.invitations i
    where i.code_hash = app_private.invite_hash(new.raw_user_meta_data ->> 'invite_code')
      and i.email = lower(new.email)
      and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  ) then
    raise exception 'LifeOS: convite inválido ou vencido';
  end if;
  return new;
end $$;
create trigger lifeos_guard_signup before insert on auth.users
  for each row execute function app_private.guard_signup();

create function app_private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, accent) values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)), 60),
    case when exists (select 1 from public.profiles) then 'salvia' else 'lavanda' end
  );
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;
create trigger lifeos_create_profile after insert on auth.users
  for each row execute function app_private.create_profile();

-- Diz à tela de cadastro se deve pedir convite. Não revela e-mails.
create function public.signup_mode() returns text
language sql stable security definer set search_path = '' as $$
  select case (select count(*) from auth.users) when 0 then 'first' when 1 then 'invite' else 'closed' end
$$;
grant execute on function public.signup_mode() to anon, authenticated;

-- ---------- Nosso Espaço ----------
create function public.create_household(p_name text default 'Nosso Espaço') returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); hid uuid;
begin
  if uid is null then raise exception 'Entre na sua conta.'; end if;
  if app_private.my_household() is not null then raise exception 'Você já faz parte de um espaço.'; end if;
  insert into public.households (name, created_by) values (btrim(p_name), uid) returning id into hid;
  insert into public.household_members (household_id, user_id) values (hid, uid);
  return hid;
end $$;

-- Devolve o código uma única vez; o banco guarda só o hash.
create function public.create_invitation(p_email text) returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  hid uuid := app_private.my_household();
  alvo text := lower(btrim(p_email));
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  c text := '';
  validade timestamptz := now() + interval '7 days';
begin
  if uid is null or hid is null then raise exception 'Crie o Nosso Espaço antes de convidar.'; end if;
  if alvo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido.'; end if;
  if exists (select 1 from auth.users u where u.id = uid and lower(u.email) = alvo) then
    raise exception 'Use o e-mail da outra pessoa.';
  end if;
  perform 1 from public.households where id = hid for update;
  if (select count(*) from public.household_members m where m.household_id = hid) >= 2 then
    raise exception 'O espaço já tem duas pessoas.';
  end if;
  update public.invitations i set revoked_at = now()
    where i.household_id = hid and i.accepted_at is null and i.revoked_at is null;
  for n in 0..9 loop c := c || substr(letras, (get_byte(bytes, n) & 31) + 1, 1); end loop;
  insert into public.invitations (household_id, email, code_hash, created_by, expires_at)
    values (hid, alvo, app_private.invite_hash(c), uid, validade);
  return query select substr(c, 1, 5) || '-' || substr(c, 6), validade;
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.invitations set revoked_at = now()
    where id = p_id and household_id = app_private.my_household() and accepted_at is null and revoked_at is null;
  if not found then raise exception 'Convite não encontrado.'; end if;
end $$;

create function public.accept_invitation(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); inv public.invitations;
begin
  if uid is null then raise exception 'Entre na sua conta.'; end if;
  if app_private.my_household() is not null then raise exception 'Você já faz parte de um espaço.'; end if;
  select i.* into inv from public.invitations i
    where i.code_hash = app_private.invite_hash(p_code)
      and i.email = (select lower(u.email) from auth.users u where u.id = uid)
      and i.accepted_at is null and i.revoked_at is null and i.expires_at > now();
  if not found then raise exception 'Convite inválido ou vencido.'; end if;
  perform 1 from public.households where id = inv.household_id for update;
  if (select count(*) from public.household_members m where m.household_id = inv.household_id) >= 2 then
    raise exception 'O espaço já tem duas pessoas.';
  end if;
  update public.invitations set accepted_at = now(), accepted_by = uid
    where id = inv.id and accepted_at is null and revoked_at is null;
  if not found then raise exception 'Convite inválido ou vencido.'; end if;
  insert into public.household_members (household_id, user_id) values (inv.household_id, uid);
  return inv.household_id;
end $$;

grant execute on function public.create_household(text), public.create_invitation(text),
  public.revoke_invitation(uuid), public.accept_invitation(text) to authenticated;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invitations enable row level security;

revoke all on public.profiles, public.user_preferences, public.households,
  public.household_members, public.invitations from anon, authenticated;
grant select on public.profiles, public.households, public.household_members, public.user_preferences to authenticated;
grant update (display_name, accent, avatar_path) on public.profiles to authenticated;
grant update (theme, assistant_name, assistant_tone, timezone, home_cards) on public.user_preferences to authenticated;
grant update (name) on public.households to authenticated;
-- code_hash fica de fora de propósito.
grant select (id, household_id, email, created_by, created_at, expires_at, accepted_at, accepted_by, revoked_at)
  on public.invitations to authenticated;

create policy ver on public.profiles for select to authenticated
  using (id = (select auth.uid()) or app_private.is_member((select app_private.my_household()), id));
create policy editar on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy proprio on public.user_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ver on public.households for select to authenticated
  using (id = (select app_private.my_household()));
create policy editar on public.households for update to authenticated
  using (id = (select app_private.my_household())) with check (id = (select app_private.my_household()));
create policy ver on public.household_members for select to authenticated
  using (household_id = (select app_private.my_household()));
create policy ver on public.invitations for select to authenticated
  using (household_id = (select app_private.my_household()));
