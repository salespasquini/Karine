-- Alinho: banco do closet. Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem perder dados.

create table if not exists public.pecas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null default '',
  categoria text not null,
  tipo_acessorio text not null default '',
  cor text not null default 'preto',
  hex text not null default '#1b1b1d',
  cores text[] not null default '{}',
  estampa text not null default 'lisa',
  tecido text not null default '',
  modelagem text not null default '',
  comprimento text not null default '',
  gola text not null default '',
  manga text not null default '',
  salto text not null default '',
  estilos text[] not null default '{}',
  ocasioes text[] not null default '{}',
  estacoes text[] not null default '{}',
  formalidade numeric not null default 3 check (formalidade between 1 and 5),
  calor numeric not null default 1 check (calor between 0 and 4),
  proporcao numeric not null default 0.8 check (proporcao > 0),
  detalhes text not null default '',
  favorita boolean not null default false,
  disponivel boolean not null default true,
  manuais text[] not null default '{}',      -- campos corrigidos por você: a IA não mexe mais neles
  vetor text not null default '',            -- assinatura visual, usada para aprender com as correções
  corte jsonb not null default '[0,0,1,1]',  -- posição da foto tratada dentro da original
  foto_original text not null default '',
  foto_tratada text not null default '',
  miniatura text not null default '',
  melhoria jsonb,                            -- foto melhorada em uso: guarda o recorte anterior para poder voltar
  criado_em timestamptz not null default now()
);
alter table public.pecas add column if not exists melhoria jsonb;
create table if not exists public.looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null default '',
  pecas uuid[] not null,
  composicao jsonb not null default '[]',    -- posição de cada foto no painel
  ocasiao text not null default '',
  estilo text not null default '',
  justificativa text not null default '',
  observacoes text not null default '',
  origem text not null default 'manual',     -- manual, stylist, dia, explorar, redescobrir ou viagem
  favorito boolean not null default false,
  criado_em timestamptz not null default now()
);
create table if not exists public.usos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  pecas uuid[] not null,
  look_id uuid references public.looks on delete set null,
  ocasiao text not null default '',
  criado_em timestamptz not null default now()
);
create table if not exists public.reacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null default current_date,
  tipo text not null check (tipo in ('aceitou', 'gostou', 'salvou', 'usou', 'nao_gostou', 'outra', 'trocou')),
  pecas uuid[] not null,
  peca_id uuid,
  ocasiao text not null default '',
  criado_em timestamptz not null default now()
);
create table if not exists public.planos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  tipo text not null default 'plano' check (tipo in ('plano', 'dia')),
  titulo text not null default '',
  ocasiao text not null default '',
  pecas uuid[] not null default '{}',
  composicao jsonb not null default '[]',
  look_id uuid references public.looks on delete set null,
  justificativa text not null default '',
  situacao text not null default 'sugerido', -- sugerido, aceito ou usado
  recusados jsonb not null default '[]',     -- combinações já recusadas naquele dia
  criado_em timestamptz not null default now()
);
create unique index if not exists um_look_do_dia on public.planos (user_id, data) where tipo = 'dia';
create table if not exists public.viagens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  destino text not null,
  lugar jsonb,
  ida date not null,
  volta date not null check (volta >= ida),
  tipo text not null default 'lazer',
  atividades text[] not null default '{}',
  especiais jsonb not null default '[]',
  clima jsonb not null default '{}',
  dias jsonb not null default '[]',          -- looks de cada dia
  excluir uuid[] not null default '{}',
  extras uuid[] not null default '{}',
  guardados uuid[] not null default '{}',    -- o que já está na mala
  criado_em timestamptz not null default now()
);
create table if not exists public.perfil (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  nome text not null default '',
  estilos text[] not null default '{}',
  cartela text not null default '',
  cidade jsonb,
  rotina jsonb not null default '{}',        -- ocasião de cada dia da semana
  indices jsonb not null default '{}'        -- último cálculo de versatilidade
);

create index if not exists pecas_do_usuario on public.pecas (user_id, criado_em desc);
create index if not exists usos_por_data on public.usos (user_id, data desc);
create index if not exists planos_por_data on public.planos (user_id, data);

-- Cada linha só pode ser lida ou alterada por quem a criou
do $$ declare t text; begin
  foreach t in array array['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens', 'perfil'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists so_quem_criou on public.%I', t);
    execute format('create policy so_quem_criou on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Fotos em pasta privada, uma por usuário
insert into storage.buckets (id, name, public, file_size_limit) values ('closet', 'closet', false, 15728640) on conflict (id) do update set public = false;
drop policy if exists "closet: so quem criou" on storage.objects;
create policy "closet: so quem criou" on storage.objects for all to authenticated
  using (bucket_id = 'closet' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'closet' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- App de uma pessoa só: depois da primeira conta, nenhuma outra pode ser criada
create or replace function public.uma_conta_so() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then raise exception 'Este closet já tem uma conta.'; end if;
  return new;
end $$;
revoke execute on function public.uma_conta_so() from public, anon, authenticated;
drop trigger if exists uma_conta_so on auth.users;
create trigger uma_conta_so before insert on auth.users for each row execute function public.uma_conta_so();
