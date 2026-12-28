-- LifeOS · Fase 7: assistente. A função roda com o acesso de quem pede; nada aqui abre dado do par.

alter table public.user_preferences
  add column assistant_enabled_at timestamptz,
  add column assistant_reads_notes boolean not null default false,
  add column assistant_reads_diary boolean not null default false;
grant update (assistant_enabled_at, assistant_reads_notes, assistant_reads_diary) on public.user_preferences to authenticated;

-- O que a assistente quer fazer e só acontece depois do toque da pessoa no aplicativo.
create table public.assistant_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  conversation_id uuid,
  tool text not null, args jsonb not null default '{}', seen jsonb,
  summary text not null check (btrim(summary) <> ''),
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed', 'cancelled')),
  result text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 day',
  foreign key (conversation_id, user_id) references public.ai_conversations (id, user_id) on delete cascade);
create index on public.assistant_actions (user_id, created_at desc);
create index on public.assistant_actions (conversation_id);
create trigger touch before update on public.assistant_actions for each row execute function app_private.touch();
alter table public.assistant_actions enable row level security;
revoke all on public.assistant_actions from anon, authenticated;
grant select, insert, update, delete on public.assistant_actions to authenticated;
create policy proprio on public.assistant_actions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A ação só anda para a frente, e o que foi mostrado na tela é exatamente o que será feito.
create function app_private.action_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.tool, new.args, new.seen, new.summary, new.user_id, new.conversation_id, new.expires_at, new.created_at)
     is distinct from (old.tool, old.args, old.seen, old.summary, old.user_id, old.conversation_id, old.expires_at, old.created_at) then
    raise exception 'Uma ação proposta não pode ser trocada.';
  end if;
  if not ((old.status = 'pending' and new.status in ('running', 'cancelled')) or (old.status = 'running' and new.status in ('done', 'failed'))) then
    raise exception 'Esta ação já foi respondida.';
  end if;
  if new.status = 'running' and old.expires_at < now() then raise exception 'Este pedido venceu. Peça de novo.'; end if;
  return new;
end $$;
create trigger guard before update on public.assistant_actions for each row execute function app_private.action_guard();
revoke execute on function app_private.action_guard() from public;
alter publication supabase_realtime add table public.assistant_actions;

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
    'notificacoes', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at), '[]') from public.notifications n)
  );
end $$;
