-- Mesa para Dois · editar as receitas que já vieram prontas.
-- Rode uma vez no SQL Editor do Supabase, depois do mesa.sql. Pode ser rodado de novo sem medo.
-- Só cria duas tabelas e cinco funções da Mesa. Não apaga nem muda nenhuma tabela, receita ou foto que já existe, e não toca em nada do LifeOS.
-- Ou entra tudo, ou não entra nada.
begin;
do $mesa$ begin
  if to_regclass('public.mesa_receitas') is null then raise exception 'Rode antes o arquivo mesa.sql. Nada foi mudado.'; end if;
end $mesa$;

-- Uma linha por receita pronta, com o mesmo identificador do livro. "edicao" vazia = como veio.
create table if not exists public.mesa_livro (
  household_id uuid not null references public.households (id) on delete cascade,
  receita text not null check (char_length(receita) between 1 and 80),
  original jsonb not null check (jsonb_typeof(original) = 'object'),
  versao int not null default 1,
  edicao jsonb check (jsonb_typeof(edicao) = 'object'),
  foto_em timestamptz,                                          -- quando vocês trocaram a foto; vazio = a foto que veio
  editada_em timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (household_id, receita)
);
-- Só as fotos que vocês trocarem. As que vieram prontas continuam no arquivo do app.
create table if not exists public.mesa_livro_fotos (
  household_id uuid not null,
  receita text not null,
  dados text not null check (dados ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$' and char_length(dados) <= 500000),
  primary key (household_id, receita),
  foreign key (household_id, receita) references public.mesa_livro (household_id, receita) on delete cascade
);

-- Segurança: só quem é da casa lê, e ninguém escreve direto. Toda mudança passa pelas funções abaixo, que conferem a casa.
do $mesa$ declare t text; begin
  foreach t in array array['mesa_livro', 'mesa_livro_fotos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists ver on public.%I', t);
    execute format('create policy ver on public.%I for select to authenticated using (household_id = (select app_private.my_household()))', t);
  end loop;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mesa_livro') then alter publication supabase_realtime add table public.mesa_livro; end if;
end $mesa$;

-- O app entrega as receitas do livro uma vez. Repetir não duplica, e a versão editada por vocês nunca é tocada.
create or replace function public.mesa_guardar_livro(p_receitas jsonb, p_versao int) returns int
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); n int;
begin
  if jsonb_typeof(p_receitas) is distinct from 'array' or jsonb_array_length(p_receitas) not between 1 and 1000 or p_versao is null then raise exception 'O livro veio incompleto. Nada foi mudado.'; end if;
  insert into public.mesa_livro as l (household_id, receita, original, versao) select distinct on (x ->> 'id') h, x ->> 'id', x, p_versao from jsonb_array_elements(p_receitas) x
    on conflict (household_id, receita) do update set original = excluded.original, versao = excluded.versao where excluded.versao > l.versao;
  get diagnostics n = row_count; return n;
end $$;

-- Confere e arruma o que foi escrito, com as mesmas regras das receitas de vocês.
create or replace function app_private.mesa_edicao(d jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare campo text; maximo int; r jsonb := '{}'; l jsonb;
begin
  if jsonb_typeof(d) is distinct from 'object' then raise exception 'A receita veio incompleta. Nada foi mudado.'; end if;
  for campo, maximo in values ('titulo', 100), ('resumo', 200), ('rende', 40), ('dica', 1000), ('capitulo', 40), ('sub', 1000), ('com', 1000) loop
    if char_length(btrim(coalesce(d ->> campo, ''))) > maximo then raise exception 'O campo % ficou longo demais: o limite é de % letras.', case campo when 'titulo' then 'nome' when 'sub' then 'trocas' when 'com' then 'vai bem com' else campo end, maximo; end if;
    r := r || jsonb_build_object(campo, btrim(coalesce(d ->> campo, '')));
  end loop;
  if r ->> 'titulo' = '' then raise exception 'A receita precisa de um nome.'; end if;
  if r ->> 'capitulo' = '' then raise exception 'Escolha a categoria.'; end if;
  if coalesce(d ->> 'minutos', '') !~ '^\d{1,4}$' or (d ->> 'minutos')::int not between 1 and 1440 then raise exception 'Confira o tempo em minutos.'; end if;
  if coalesce(d ->> 'nivel', '') !~ '^[123]$' then raise exception 'Confira a dificuldade.'; end if;
  r := r || jsonb_build_object('minutos', (d ->> 'minutos')::int, 'nivel', (d ->> 'nivel')::int);
  foreach campo in array array['refeicoes', 'ingredientes', 'passos'] loop
    if jsonb_typeof(d -> campo) is distinct from 'array' then raise exception 'A receita veio incompleta. Nada foi mudado.'; end if;
    select coalesce(jsonb_agg(btrim(v) order by n), '[]') into l from jsonb_array_elements_text(d -> campo) with ordinality e(v, n) where btrim(v) <> '';
    if campo <> 'refeicoes' and (jsonb_array_length(l) > 80 or char_length(l::text) > 24000) then raise exception 'Os % ficaram longos demais.', campo; end if;
    r := r || jsonb_build_object(campo, l);
  end loop;
  if jsonb_array_length(r -> 'ingredientes') = 0 then raise exception 'Escreva pelo menos um ingrediente.'; end if;
  if jsonb_array_length(r -> 'refeicoes') not between 1 and 5 or exists (select 1 from jsonb_array_elements_text(r -> 'refeicoes') v where v not in ('cafe', 'almoco', 'lanche', 'jantar', 'sobremesa')) then raise exception 'Escolha a refeição.'; end if;
  return r;
end $$;

-- Guarda a edição ao lado da original. p_foto: vazio = não mexe, 'tirar' = volta à foto que veio.
create or replace function public.mesa_salvar_do_livro(p_receita text, p_dados jsonb, p_foto text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); d jsonb := app_private.mesa_edicao(p_dados);
begin
  update public.mesa_livro set edicao = d, editada_em = clock_timestamp(), updated_by = auth.uid(),
    foto_em = case when p_foto is null then foto_em when p_foto = 'tirar' then null else clock_timestamp() end where household_id = h and receita = p_receita;
  if not found then raise exception 'Não encontrei esta receita no banco. Feche e abra o app e tente de novo.'; end if;
  if p_foto = 'tirar' then delete from public.mesa_livro_fotos where household_id = h and receita = p_receita;
  elsif p_foto is not null then insert into public.mesa_livro_fotos (household_id, receita, dados) values (h, p_receita, p_foto) on conflict (household_id, receita) do update set dados = excluded.dados; end if;
  return p_receita;
end $$;

-- Volta uma receita pronta ao que era. Só tira a edição e a foto que vocês puseram nela.
create or replace function public.mesa_original_do_livro(p_receita text) returns text
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa();
begin
  update public.mesa_livro set edicao = null, foto_em = null, editada_em = clock_timestamp(), updated_by = auth.uid() where household_id = h and receita = p_receita;
  if not found then raise exception 'Não encontrei esta receita no banco. Feche e abra o app e tente de novo.'; end if;
  delete from public.mesa_livro_fotos where household_id = h and receita = p_receita;
  return p_receita;
end $$;

-- Cópia de segurança: traz as edições que faltam aqui. Nunca passa por cima de uma edição que já existe.
create or replace function public.mesa_restaurar_edicoes(p_copia jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare h uuid := app_private.mesa_casa(); x jsonb; n int := 0; f text;
begin
  if p_copia ->> 'app' is distinct from 'mesa-para-dois' then raise exception 'Este arquivo não é uma cópia da Mesa.'; end if;
  if jsonb_typeof(p_copia -> 'edicoes') is distinct from 'array' then return 0; end if;
  if jsonb_array_length(p_copia -> 'edicoes') > 1000 then raise exception 'A cópia está incompleta. Nada foi mudado.'; end if;
  for x in select * from jsonb_array_elements(p_copia -> 'edicoes') loop
    f := (select y ->> 'dados' from jsonb_array_elements(case when jsonb_typeof(p_copia -> 'edicoes_fotos') = 'array' then p_copia -> 'edicoes_fotos' else '[]' end) y where y ->> 'receita' = x ->> 'receita' limit 1);
    insert into public.mesa_livro as l (household_id, receita, original, versao, edicao, foto_em, editada_em, updated_by)
      values (h, x ->> 'receita', x -> 'original', 0, app_private.mesa_edicao(x -> 'edicao'), case when f is not null then clock_timestamp() end, clock_timestamp(), auth.uid())
      on conflict (household_id, receita) do update set edicao = excluded.edicao, foto_em = excluded.foto_em, editada_em = excluded.editada_em, updated_by = excluded.updated_by where l.edicao is null;
    if found then n := n + 1; if f is not null then insert into public.mesa_livro_fotos (household_id, receita, dados) values (h, x ->> 'receita', f) on conflict (household_id, receita) do update set dados = excluded.dados; end if; end if;
  end loop;
  return n;
end $$;

revoke execute on function public.mesa_guardar_livro(jsonb, int), public.mesa_salvar_do_livro(text, jsonb, text), public.mesa_original_do_livro(text), public.mesa_restaurar_edicoes(jsonb), app_private.mesa_edicao(jsonb) from public, anon, authenticated;
grant execute on function public.mesa_guardar_livro(jsonb, int), public.mesa_salvar_do_livro(text, jsonb, text), public.mesa_original_do_livro(text), public.mesa_restaurar_edicoes(jsonb) to authenticated;
commit;
notify pgrst, 'reload schema';
select 'Pronto: já dá para editar as receitas do livro.' as resultado;
