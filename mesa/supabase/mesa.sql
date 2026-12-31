-- Mesa para Dois · estoque, lista, receitas e preferências da casa.
-- Cole tudo no SQL Editor do projeto Supabase que já tem o LifeOS e toque em Run. Usa as mesmas contas e o mesmo Nosso Espaço.
-- Só cria coisas novas (mesa_*) e pode ser rodado de novo sem medo: não apaga nem muda dados. Ou entra tudo, ou não entra nada.
begin;
do $mesa$ begin
  if to_regclass('public.household_members') is null then raise exception 'Este projeto ainda não tem o LifeOS. Confira se você abriu o projeto certo.'; end if;
end $mesa$;

-- ===== 1. Base: só na primeira vez =====
do $primeira$ begin if to_regclass('public.mesa_itens') is null then execute $base$

create table public.mesa_itens (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  chave text not null check (char_length(chave) between 1 and 80),
  quantidade numeric(10, 3) check (quantidade >= 0),           -- vazio = "tem em casa", sem quantidade exata
  unidade text not null default 'un' check (char_length(unidade) between 1 and 12),
  categoria text not null default 'outros' check (categoria in ('geladeira', 'freezer', 'despensa', 'hortifruti', 'carnes', 'laticinios', 'outros')),
  local text not null default 'despensa' check (local in ('geladeira', 'freezer', 'despensa', 'fruteira')),
  validade date,
  obs text not null default '' check (char_length(obs) <= 300),
  acabou_em timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.mesa_itens (household_id);

-- Histórico de tudo que entrou e saiu. Só o banco escreve aqui.
create table public.mesa_movimentos (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  item_id uuid references public.mesa_itens (id) on delete set null,
  nome text not null,
  chave text not null,
  motivo text not null check (motivo in ('compra', 'inicial', 'consumo', 'correcao', 'receita', 'acabou', 'ajuste', 'removido')),
  delta numeric(10, 3),
  unidade text not null,
  antes numeric(10, 3),
  antes_unidade text,
  antes_acabou timestamptz,
  novo boolean not null default false,
  desfeito_em timestamptz,
  por uuid references public.profiles (id) on delete set null,
  quando timestamptz not null default now()
);
create index on public.mesa_movimentos (household_id, quando desc);
create index on public.mesa_movimentos (item_id, id desc);

create table public.mesa_compras (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  chave text not null check (char_length(chave) between 1 and 80),
  quantidade numeric(10, 3) check (quantidade > 0),
  unidade text not null default 'un' check (char_length(unidade) between 1 and 12),
  categoria text not null default 'outros',
  origem text not null default 'manual' check (origem in ('manual', 'receita', 'acabou', 'reposicao')),
  origem_texto text not null default '' check (char_length(origem_texto) <= 120),
  comprado_em timestamptz,
  comprado_por uuid references public.profiles (id) on delete set null,
  guardado_em timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.mesa_compras (household_id, guardado_em);

create table public.mesa_marcas (
  household_id uuid not null references public.households (id) on delete cascade,
  receita text not null check (char_length(receita) between 1 and 80),
  favorita boolean not null default false,
  experimentar boolean not null default false,
  nao_gostamos boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (household_id, receita)
);

create table public.mesa_preparos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  receita text not null check (char_length(receita) between 1 and 80),
  dia date not null,
  nota smallint check (nota between 1 and 3),
  comentario text not null default '' check (char_length(comentario) <= 300),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.mesa_preparos (household_id, dia desc);

create table public.mesa_plano (
  household_id uuid not null references public.households (id) on delete cascade,
  dia date not null,
  refeicao text not null check (refeicao in ('cafe', 'almoco', 'lanche', 'jantar', 'sobremesa')),
  receita text not null check (char_length(receita) between 1 and 80),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (household_id, dia, refeicao)
);

create table public.mesa_config (
  household_id uuid primary key references public.households (id) on delete cascade,
  evitar text[] not null default '{}' check (cardinality(evitar) <= 100),
  precos jsonb not null default '{}' check (jsonb_typeof(precos) = 'object' and pg_column_size(precos) < 20000),
  livro text check (char_length(livro) <= 100),                 -- chave que abre o livro de receitas; só a casa lê
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------- casa e autoria: quem decide é o banco, nunca o aparelho ----------
create function app_private.mesa_carimbo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    return jsonb_populate_record(new, jsonb_build_object('household_id', app_private.my_household(), 'created_by', auth.uid(), 'updated_by', auth.uid(), 'updated_at', now()));
  end if;
  -- Conta apagada: as chaves estrangeiras limpam a autoria sem ninguém logado.
  if auth.uid() is null then return new; end if;
  return jsonb_populate_record(new, jsonb_strip_nulls(jsonb_build_object('household_id', old.household_id, 'updated_by', auth.uid(), 'updated_at', now())));
end $$;

do $mesa$ declare t text; begin
  foreach t in array array['mesa_itens', 'mesa_movimentos', 'mesa_compras', 'mesa_marcas', 'mesa_preparos', 'mesa_plano', 'mesa_config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy ver on public.%I for select to authenticated using (household_id = (select app_private.my_household()))', t);
    if t <> 'mesa_movimentos' then
      execute format('create policy mudar on public.%I for update to authenticated using (household_id = (select app_private.my_household())) with check (household_id = (select app_private.my_household()))', t);
      execute format('create policy criar on public.%I for insert to authenticated with check (household_id = (select app_private.my_household()))', t);
      execute format('create policy tirar on public.%I for delete to authenticated using (household_id = (select app_private.my_household()))', t);
      execute format('create trigger carimbo before insert or update on public.%I for each row execute function app_private.mesa_carimbo()', t);
    end if;
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $mesa$;

-- Quantidade só muda pelas funções abaixo, que registram o movimento.
grant delete on public.mesa_itens, public.mesa_compras, public.mesa_plano, public.mesa_preparos to authenticated;
grant update (nome, chave, categoria, local, validade, obs) on public.mesa_itens to authenticated;
grant update (nome, chave, quantidade, unidade, categoria) on public.mesa_compras to authenticated;
-- household_id vai na chave do "salvar por cima"; o carimbo troca pelo valor certo.
grant insert, update on public.mesa_marcas, public.mesa_plano, public.mesa_config to authenticated;
grant update (nota, comentario) on public.mesa_preparos to authenticated;

create function app_private.mesa_casa() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare h uuid := app_private.my_household();
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if h is null then raise exception 'Criem o Nosso Espaço no LifeOS antes de usar a Mesa.'; end if;
  return h;
end $$;

create function app_private.mesa_trava(p_item uuid) returns public.mesa_itens
language plpgsql security definer set search_path = '' as $$
declare i public.mesa_itens; h uuid := app_private.mesa_casa();
begin
  select * into i from public.mesa_itens where id = p_item and household_id = h for update;
  if not found then raise exception 'Este item não está mais no estoque.'; end if;
  return i;
end $$;

create function app_private.mesa_anota(i public.mesa_itens, p_motivo text, p_delta numeric, p_unidade text, p_novo boolean default false) returns bigint
language sql security definer set search_path = '' as $$
  insert into public.mesa_movimentos (household_id, item_id, nome, chave, motivo, delta, unidade, antes, antes_unidade, antes_acabou, novo, por)
  values (i.household_id, i.id, i.nome, i.chave, p_motivo, p_delta, p_unidade, case when p_novo then null else i.quantidade end, i.unidade, i.acabou_em, p_novo, auth.uid()) returning id
$$;

-- Apagar um item deixa o rastro de quem apagou.
create function app_private.mesa_ao_apagar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and exists (select 1 from public.households where id = old.household_id) then
    insert into public.mesa_movimentos (household_id, nome, chave, motivo, delta, unidade, antes, antes_unidade, por)
      values (old.household_id, old.nome, old.chave, 'removido', null, old.unidade, old.quantidade, old.unidade, auth.uid());
  end if;
  return null;
end $$;
create trigger rastro after delete on public.mesa_itens for each row execute function app_private.mesa_ao_apagar();

-- ---------- estoque ----------
-- Guarda vários itens de uma vez. Cada um: {nome, chave, quantidade?, unidade, categoria, local, validade?, obs?, item_id?, compra_id?}
create function public.mesa_adicionar(p_itens jsonb, p_motivo text default 'compra') returns int
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); x jsonb; i public.mesa_itens; q numeric; u text; f numeric; n int := 0; v date;
begin
  if p_motivo not in ('compra', 'inicial') then raise exception 'Motivo inválido.'; end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) not between 1 and 150 then raise exception 'Escolha de 1 a 150 itens.'; end if;
  for x in select * from jsonb_array_elements(p_itens) loop
    -- Veio da lista: só entra uma vez, mesmo que os dois toquem em Guardar ao mesmo tempo.
    if x ->> 'compra_id' is not null then
      update public.mesa_compras set guardado_em = now(), comprado_em = coalesce(comprado_em, now()), comprado_por = coalesce(comprado_por, auth.uid())
        where id = (x ->> 'compra_id')::uuid and household_id = h and guardado_em is null;
      if not found then continue; end if;
    end if;
    q := round((x ->> 'quantidade')::numeric, 3); u := coalesce(nullif(x ->> 'unidade', ''), 'un'); v := (x ->> 'validade')::date;
    if q is not null and (q <= 0 or q > 100000) then raise exception 'Confira a quantidade de %.', x ->> 'nome'; end if;
    i := null;
    if x ->> 'item_id' is not null then
      select * into i from public.mesa_itens where id = (x ->> 'item_id')::uuid and household_id = h for update;
    end if;
    if i.id is not null and (i.acabou_em is not null or i.quantidade = 0 or i.quantidade is null or q is null or i.unidade = u or (i.unidade, u) in (('kg', 'g'), ('g', 'kg'), ('L', 'ml'), ('ml', 'L'))) then
      f := case when i.unidade in ('kg', 'L') and u in ('g', 'ml') then 0.001 when i.unidade in ('g', 'ml') and u in ('kg', 'L') then 1000 else 1 end;
      perform app_private.mesa_anota(i, p_motivo, q, u);
      update public.mesa_itens set
        unidade = case when i.acabou_em is not null or i.quantidade = 0 or i.quantidade is null then u else i.unidade end,
        quantidade = case when i.acabou_em is not null or i.quantidade = 0 then q when i.quantidade is null then q when q is null then i.quantidade else i.quantidade + q * f end,
        validade = case when i.acabou_em is not null then v else least(i.validade, v) end,
        acabou_em = null where id = i.id;
    else
      insert into public.mesa_itens (nome, chave, quantidade, unidade, categoria, local, validade, obs)
        values (btrim(x ->> 'nome'), x ->> 'chave', q, u, coalesce(x ->> 'categoria', 'outros'), coalesce(x ->> 'local', 'despensa'), v, coalesce(x ->> 'obs', '')) returning * into i;
      perform app_private.mesa_anota(i, p_motivo, q, u, true);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- + e −. Soma no valor que está no banco, então dois toques ao mesmo tempo contam os dois. Chegou a zero, acabou.
create function public.mesa_mudar(p_item uuid, p_delta numeric, p_motivo text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i public.mesa_itens := app_private.mesa_trava(p_item); novo numeric; m bigint;
begin
  if p_motivo is not null and p_motivo <> 'receita' then raise exception 'Motivo inválido.'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then raise exception 'Quantidade inválida.'; end if;
  if i.quantidade is null then raise exception '% está sem quantidade. Toque no item para informar.', i.nome; end if;
  novo := greatest(i.quantidade + round(p_delta, 3), 0);
  m := app_private.mesa_anota(i, coalesce(p_motivo, case when p_delta > 0 then 'correcao' else 'consumo' end), novo - i.quantidade, i.unidade);
  update public.mesa_itens set quantidade = novo, acabou_em = case when novo = 0 then coalesce(acabou_em, now()) end where id = i.id;
  return m;
end $$;

create function public.mesa_acabou(p_item uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i public.mesa_itens := app_private.mesa_trava(p_item); m bigint;
begin
  if i.acabou_em is not null then return null; end if;
  m := app_private.mesa_anota(i, 'acabou', -i.quantidade, i.unidade);
  update public.mesa_itens set quantidade = 0, acabou_em = now() where id = i.id;
  return m;
end $$;

-- Acerto: "na verdade tem tanto". Não conta como compra nem como consumo.
create function public.mesa_definir(p_item uuid, p_quantidade numeric, p_unidade text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i public.mesa_itens := app_private.mesa_trava(p_item); m bigint;
begin
  if p_quantidade is not null and (p_quantidade < 0 or p_quantidade > 100000) then raise exception 'Quantidade inválida.'; end if;
  m := app_private.mesa_anota(i, 'ajuste', null, p_unidade);
  update public.mesa_itens set quantidade = round(p_quantidade, 3), unidade = p_unidade, acabou_em = case when p_quantidade = 0 then now() end where id = i.id;
  return m;
end $$;

-- Volta o último movimento de um item. Se alguém mexeu depois, avisa em vez de apagar o que o outro fez.
create function public.mesa_desfazer(p_movimento bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); m public.mesa_movimentos;
begin
  select * into m from public.mesa_movimentos where id = p_movimento and household_id = h and desfeito_em is null;
  if not found or m.item_id is null or m.novo then raise exception 'Não dá mais para desfazer.'; end if;
  perform 1 from public.mesa_itens where id = m.item_id for update;
  if exists (select 1 from public.mesa_movimentos where item_id = m.item_id and id > m.id and desfeito_em is null) then
    raise exception '% já mudou depois disso. Ajuste pelo item.', m.nome;
  end if;
  update public.mesa_movimentos set desfeito_em = now() where id = m.id and desfeito_em is null;
  if not found then raise exception 'Não dá mais para desfazer.'; end if;
  update public.mesa_itens set quantidade = m.antes, unidade = m.antes_unidade, acabou_em = m.antes_acabou where id = m.item_id;
end $$;

-- "Fizemos": guarda no histórico e dá a baixa que a pessoa confirmou. Tudo junto ou nada.
create function public.mesa_preparar(p_receita text, p_dia date, p_nota int, p_comentario text, p_baixas jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r uuid; x jsonb; h uuid := app_private.mesa_casa();
begin
  insert into public.mesa_preparos (receita, dia, nota, comentario) values (p_receita, p_dia, p_nota, coalesce(p_comentario, '')) returning id into r;
  for x in select * from jsonb_array_elements(coalesce(p_baixas, '[]')) loop
    if (x ->> 'acabou')::boolean then perform public.mesa_acabou((x ->> 'item_id')::uuid);
    else perform public.mesa_mudar((x ->> 'item_id')::uuid, -abs((x ->> 'quantidade')::numeric), 'receita'); end if;
  end loop;
  return r;
end $$;

-- ---------- lista de compras ----------
-- Junta com o que já está pendente: nada de "leite" duas vezes.
create function public.mesa_listar(p_itens jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); x jsonb; c public.mesa_compras; q numeric; u text; o text; n int := 0;
begin
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) not between 1 and 150 then raise exception 'Escolha de 1 a 150 itens.'; end if;
  perform 1 from public.households where id = h for update;  -- um de cada vez, para os dois não criarem o mesmo item
  for x in select * from jsonb_array_elements(p_itens) loop
    q := round((x ->> 'quantidade')::numeric, 3); u := coalesce(nullif(x ->> 'unidade', ''), 'un'); o := coalesce(x ->> 'origem', 'manual');
    select * into c from public.mesa_compras where household_id = h and chave = x ->> 'chave' and comprado_em is null and guardado_em is null and (unidade = u or q is null or quantidade is null) limit 1;
    if found then
      update public.mesa_compras set
        unidade = case when quantidade is null and q is not null then u else unidade end,
        quantidade = case when q is null then quantidade when quantidade is null then q when o in ('manual', 'receita') then quantidade + q else greatest(quantidade, q) end,
        origem_texto = case when origem_texto = '' then left(coalesce(x ->> 'origem_texto', ''), 120) else origem_texto end where id = c.id;
    else
      insert into public.mesa_compras (nome, chave, quantidade, unidade, categoria, origem, origem_texto)
        values (btrim(x ->> 'nome'), x ->> 'chave', q, u, coalesce(x ->> 'categoria', 'outros'), o, left(coalesce(x ->> 'origem_texto', ''), 120));
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

create function public.mesa_comprei(p_compra uuid, p_sim boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa();
begin
  update public.mesa_compras set comprado_em = case when p_sim then now() end, comprado_por = case when p_sim then auth.uid() end
    where id = p_compra and household_id = h and guardado_em is null;
end $$;

-- ---------- quem pode chamar o quê ----------
revoke execute on function app_private.mesa_carimbo(), app_private.mesa_casa(), app_private.mesa_trava(uuid), app_private.mesa_ao_apagar(),
  app_private.mesa_anota(public.mesa_itens, text, numeric, text, boolean) from public, anon, authenticated;
revoke execute on function public.mesa_adicionar(jsonb, text), public.mesa_mudar(uuid, numeric, text), public.mesa_acabou(uuid), public.mesa_definir(uuid, numeric, text),
  public.mesa_desfazer(bigint), public.mesa_preparar(text, date, int, text, jsonb), public.mesa_listar(jsonb), public.mesa_comprei(uuid, boolean) from public, anon;
grant execute on function public.mesa_adicionar(jsonb, text), public.mesa_mudar(uuid, numeric, text), public.mesa_acabou(uuid), public.mesa_definir(uuid, numeric, text),
  public.mesa_desfazer(bigint), public.mesa_preparar(text, date, int, text, jsonb), public.mesa_listar(jsonb), public.mesa_comprei(uuid, boolean) to authenticated;
$base$; end if; end $primeira$;

-- ===== 2. Receitas de vocês, cópia de segurança e sinal diário =====
alter table public.mesa_config add column if not exists copia_em timestamptz;

-- ---------- receitas de vocês ----------
-- A foto fica em outra tabela: a lista de receitas é relida o tempo todo e precisa ser leve.
create table if not exists public.mesa_receitas (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 100),
  resumo text not null default '' check (char_length(resumo) <= 200),
  minutos int not null check (minutos between 1 and 1440),
  rende text not null default '' check (char_length(rende) <= 40),
  nivel smallint not null default 1 check (nivel between 1 and 3),
  refeicoes text[] not null check (cardinality(refeicoes) between 1 and 5 and refeicoes <@ array['cafe', 'almoco', 'lanche', 'jantar', 'sobremesa']),
  ingredientes text[] not null check (cardinality(ingredientes) between 1 and 80 and char_length(array_to_string(ingredientes, '')) <= 8000),
  passos text[] not null default '{}' check (cardinality(passos) <= 80 and char_length(array_to_string(passos, '')) <= 20000),
  dica text not null default '' check (char_length(dica) <= 1000),
  foto_em timestamptz,                                          -- quando a foto mudou; vazio = sem foto
  apagada_em timestamptz,                                       -- apagada some das listas, mas o histórico guarda o nome
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mesa_receitas_casa on public.mesa_receitas (household_id);
create table if not exists public.mesa_fotos (
  receita_id uuid primary key references public.mesa_receitas (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  dados text not null check (dados ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$' and char_length(dados) <= 500000)
);
create index if not exists mesa_fotos_casa on public.mesa_fotos (household_id);
do $mesa$ declare t text; begin
  foreach t in array array['mesa_receitas', 'mesa_fotos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists ver on public.%I', t);
    execute format('create policy ver on public.%I for select to authenticated using (household_id = (select app_private.my_household()))', t);
  end loop;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mesa_receitas') then alter publication supabase_realtime add table public.mesa_receitas; end if;
end $mesa$;

-- Cria (p_id vazio) ou muda uma receita da casa, com a foto junto. p_foto: vazio = não mexe, 'tirar' = sem foto.
create or replace function public.mesa_salvar_receita(p_id uuid, p_dados jsonb, p_foto text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); r uuid := p_id; f timestamptz := case when p_foto is null or p_foto = 'tirar' then null else clock_timestamp() end;
  ing text[] := (select coalesce(array_agg(btrim(v)), '{}') from jsonb_array_elements_text(p_dados -> 'ingredientes') v where btrim(v) <> '');
  pas text[] := (select coalesce(array_agg(btrim(v)), '{}') from jsonb_array_elements_text(p_dados -> 'passos') v where btrim(v) <> '');
  ref text[] := (select coalesce(array_agg(distinct v), '{}') from jsonb_array_elements_text(p_dados -> 'refeicoes') v);
begin
  if btrim(coalesce(p_dados ->> 'titulo', '')) = '' then raise exception 'A receita precisa de um nome.'; end if;
  if cardinality(ing) = 0 then raise exception 'Escreva pelo menos um ingrediente.'; end if;
  if r is null then
    insert into public.mesa_receitas (household_id, titulo, resumo, minutos, rende, nivel, refeicoes, ingredientes, passos, dica, foto_em, created_by, updated_by)
      values (h, btrim(p_dados ->> 'titulo'), btrim(coalesce(p_dados ->> 'resumo', '')), (p_dados ->> 'minutos')::int, btrim(coalesce(p_dados ->> 'rende', '')), coalesce((p_dados ->> 'nivel')::int, 1), ref, ing, pas, btrim(coalesce(p_dados ->> 'dica', '')), f, auth.uid(), auth.uid()) returning id into r;
  else
    update public.mesa_receitas set titulo = btrim(p_dados ->> 'titulo'), resumo = btrim(coalesce(p_dados ->> 'resumo', '')), minutos = (p_dados ->> 'minutos')::int, rende = btrim(coalesce(p_dados ->> 'rende', '')),
      nivel = coalesce((p_dados ->> 'nivel')::int, 1), refeicoes = ref, ingredientes = ing, passos = pas, dica = btrim(coalesce(p_dados ->> 'dica', '')), foto_em = case when p_foto is null then foto_em else f end, updated_by = auth.uid(), updated_at = now()
      where id = r and household_id = h and apagada_em is null;
    if not found then raise exception 'Esta receita não existe mais.'; end if;
  end if;
  if p_foto = 'tirar' then delete from public.mesa_fotos where receita_id = r and household_id = h;
  elsif p_foto is not null then insert into public.mesa_fotos (receita_id, household_id, dados) values (r, h, p_foto) on conflict (receita_id) do update set dados = excluded.dados; end if;
  return r;
end $$;
-- Apagar tem volta: p_sim = false desfaz.
create or replace function public.mesa_apagar_receita(p_id uuid, p_sim boolean default true) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa();
begin
  update public.mesa_receitas set apagada_em = case when p_sim then now() end, updated_by = auth.uid(), updated_at = now() where id = p_id and household_id = h;
  if not found then raise exception 'Esta receita não existe mais.'; end if;
  return true;
end $$;
revoke execute on function public.mesa_salvar_receita(uuid, jsonb, text), public.mesa_apagar_receita(uuid, boolean) from public, anon, authenticated;
grant execute on function public.mesa_salvar_receita(uuid, jsonb, text), public.mesa_apagar_receita(uuid, boolean) to authenticated;

-- Ao restaurar, a autoria e as datas da cópia são mantidas. Só mesa_restaurar liga este modo.
create or replace function app_private.mesa_carimbo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('mesa.restaurando', true) = 'sim' then return new; end if;
  if tg_op = 'INSERT' then
    return jsonb_populate_record(new, jsonb_build_object('household_id', app_private.my_household(), 'created_by', auth.uid(), 'updated_by', auth.uid(), 'updated_at', now()));
  end if;
  -- Conta apagada: as chaves estrangeiras limpam a autoria sem ninguém logado.
  if auth.uid() is null then return new; end if;
  return jsonb_populate_record(new, jsonb_strip_nulls(jsonb_build_object('household_id', old.household_id, 'updated_by', auth.uid(), 'updated_at', now())));
end $$;

-- Traz da cópia o que não existe mais aqui. Nunca apaga nem sobrescreve o que já existe.
create or replace function public.mesa_restaurar(p_copia jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); t text; r jsonb := '{}'; n int; c jsonb;
begin
  if p_copia ->> 'app' is distinct from 'mesa-para-dois' then raise exception 'Este arquivo não é uma cópia da Mesa.'; end if;
  foreach t in array array['itens', 'compras', 'marcas', 'preparos', 'plano', 'movimentos'] loop
    if jsonb_typeof(p_copia -> t) is distinct from 'array' or jsonb_array_length(p_copia -> t) > 20000 then raise exception 'A cópia está incompleta. Nada foi mudado.'; end if;
  end loop;
  perform 1 from public.households where id = h for update;
  perform set_config('mesa.restaurando', 'sim', true);
  create temp table mesa_gente on commit drop as select id from public.profiles;
  -- A casa é sempre a de quem restaura; autoria de conta que não existe mais fica em branco.
  p_copia := (select jsonb_object_agg(k, case when jsonb_typeof(v) = 'array' then (select coalesce(jsonb_agg(x || jsonb_build_object('household_id', h)
      || (select coalesce(jsonb_object_agg(q, null), '{}') from unnest(array['created_by', 'updated_by', 'comprado_por', 'por']) q where x ->> q is not null and not exists (select 1 from pg_temp.mesa_gente g where g.id::text = x ->> q))), '[]') from jsonb_array_elements(v) x) else v end) from jsonb_each(p_copia) e(k, v));
  insert into public.mesa_itens select x.* from jsonb_populate_recordset(null::public.mesa_itens, p_copia -> 'itens') x
    where not exists (select 1 from public.mesa_itens i where i.household_id = h and i.chave = x.chave and i.local = x.local) on conflict do nothing;
  get diagnostics n = row_count; r := r || jsonb_build_object('itens', n);
  insert into public.mesa_compras select x.* from jsonb_populate_recordset(null::public.mesa_compras, p_copia -> 'compras') x
    where x.guardado_em is null and not exists (select 1 from public.mesa_compras i where i.household_id = h and i.chave = x.chave and i.guardado_em is null) on conflict do nothing;
  get diagnostics n = row_count; r := r || jsonb_build_object('compras', n);
  insert into public.mesa_marcas select x.* from jsonb_populate_recordset(null::public.mesa_marcas, p_copia -> 'marcas') x on conflict do nothing;
  get diagnostics n = row_count; r := r || jsonb_build_object('marcas', n);
  insert into public.mesa_preparos select x.* from jsonb_populate_recordset(null::public.mesa_preparos, p_copia -> 'preparos') x on conflict do nothing;
  get diagnostics n = row_count; r := r || jsonb_build_object('preparos', n);
  insert into public.mesa_plano select x.* from jsonb_populate_recordset(null::public.mesa_plano, p_copia -> 'plano') x on conflict do nothing;
  insert into public.mesa_movimentos (household_id, item_id, nome, chave, motivo, delta, unidade, antes, antes_unidade, antes_acabou, novo, desfeito_em, por, quando)
    select h, (select i.id from public.mesa_itens i where i.id = x.item_id and i.household_id = h), x.nome, x.chave, x.motivo, x.delta, x.unidade, x.antes, x.antes_unidade, x.antes_acabou, x.novo, x.desfeito_em, x.por, x.quando
    from jsonb_populate_recordset(null::public.mesa_movimentos, p_copia -> 'movimentos') x
    where not exists (select 1 from public.mesa_movimentos m where m.household_id = h and m.chave = x.chave and m.quando = x.quando and m.motivo = x.motivo) order by x.id;
  get diagnostics n = row_count; r := r || jsonb_build_object('movimentos', n);
  c := p_copia -> 'config';
  if jsonb_typeof(c) = 'object' then
    insert into public.mesa_config (household_id, evitar, precos) values (h, coalesce((select array_agg(v) from jsonb_array_elements_text(c -> 'evitar') v), '{}'), coalesce(c -> 'precos', '{}'))
      on conflict (household_id) do update set precos = excluded.precos || public.mesa_config.precos,
        evitar = (select array_agg(distinct v) from unnest(public.mesa_config.evitar || excluded.evitar) v);
  end if;
  -- Cópias antigas não têm receitas de vocês.
  if jsonb_typeof(p_copia -> 'receitas') = 'array' then
    insert into public.mesa_receitas select x.* from jsonb_populate_recordset(null::public.mesa_receitas, p_copia -> 'receitas') x on conflict do nothing;
    get diagnostics n = row_count; r := r || jsonb_build_object('receitas', n);
    if jsonb_typeof(p_copia -> 'fotos') = 'array' then
      insert into public.mesa_fotos select x.* from jsonb_populate_recordset(null::public.mesa_fotos, p_copia -> 'fotos') x where exists (select 1 from public.mesa_receitas m where m.id = x.receita_id and m.household_id = h) on conflict do nothing;
    end if;
  end if;
  drop table pg_temp.mesa_gente; perform set_config('mesa.restaurando', '', true);
  return r;
end $$;

-- Sinal: duas vezes por dia o banco faz um pedido a si mesmo pela porta da frente, como o app faria.
-- Serve para o plano gratuito não pausar em semanas de pouco uso. Não leva dado nenhum.
create extension if not exists pg_net;
create extension if not exists pg_cron;
create table if not exists app_private.mesa_sinal (um boolean primary key default true check (um), url text not null, chave text not null, visto_em timestamptz);
revoke all on app_private.mesa_sinal from public, anon, authenticated;

create or replace function public.mesa_sinal() returns boolean
language plpgsql security definer set search_path = '' as $$
begin update app_private.mesa_sinal set visto_em = now() where visto_em is null or visto_em < now() - interval '1 hour'; return true; end $$;

create or replace function app_private.mesa_mandar_sinal() returns void
language sql security definer set search_path = '' as $$
  select net.http_post(url := s.url || '/rest/v1/rpc/mesa_sinal', body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', s.chave)) from app_private.mesa_sinal s
$$;

-- O app conta ao banco o próprio endereço, uma vez. Devolve quando o último sinal chegou.
create or replace function public.mesa_ligar_sinal(p_url text, p_chave text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v timestamptz;
begin
  perform app_private.mesa_casa();
  if p_url !~ '^https://[a-z0-9-]+\.supabase\.co$' or p_chave !~ '^(sb_publishable_[A-Za-z0-9_-]{10,200}|eyJ[A-Za-z0-9._-]{20,1000})$' then return null; end if;
  insert into app_private.mesa_sinal as s (url, chave) values (p_url, p_chave) on conflict (um) do update set url = excluded.url, chave = excluded.chave, visto_em = null where (s.url, s.chave) <> (excluded.url, excluded.chave);
  if found then perform app_private.mesa_mandar_sinal(); end if;
  select visto_em into v from app_private.mesa_sinal; return v;
end $$;
select cron.schedule('mesa-sinal', '23 9,21 * * *', 'select app_private.mesa_mandar_sinal()');

revoke execute on function public.mesa_restaurar(jsonb), public.mesa_sinal(), public.mesa_ligar_sinal(text, text), app_private.mesa_mandar_sinal() from public, anon, authenticated;
grant execute on function public.mesa_restaurar(jsonb), public.mesa_ligar_sinal(text, text) to authenticated;
grant execute on function public.mesa_sinal() to anon;
commit;
notify pgrst, 'reload schema';
select 'Mesa para Dois instalada: ' || count(*) || ' tabelas' as resultado from pg_tables where schemaname = 'public' and tablename like 'mesa\_%';
