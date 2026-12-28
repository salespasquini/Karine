-- LifeOS · Fase 2: prévia do convite, fotos de perfil e exportação dos dados.

-- Quem tem o código vê quem convidou antes de decidir. As mesmas condições de accept_invitation.
create function public.invitation_preview(p_code text)
returns table (household_name text, inviter_name text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select h.name, p.display_name, i.expires_at
  from public.invitations i
  join public.households h on h.id = i.household_id
  left join public.profiles p on p.id = i.created_by
  where i.code_hash = app_private.invite_hash(p_code)
    and i.email = (select lower(u.email) from auth.users u where u.id = (select auth.uid()))
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
$$;

-- Exportação: roda com as permissões de quem pede, então a RLS decide o que entra.
grant select on app_private.record_tables to authenticated;
create function public.export_my_data() returns jsonb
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
    'notificacoes', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at), '[]') from public.notifications n)
  );
end $$;

revoke execute on function public.invitation_preview(text), public.export_my_data() from public, anon;
grant execute on function public.invitation_preview(text), public.export_my_data() to authenticated;

-- Fotos: bucket fechado, uma pasta por pessoa. Só o dono grava; só o par, além dele, vê.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', false, 1048576, array['image/jpeg']);
alter table public.profiles add constraint foto_na_propria_pasta check (avatar_path like id::text || '/%');

create policy lifeos_avatar_ver on storage.objects for select to authenticated using (
  bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.id::text = (storage.foldername(name))[1]));
create policy lifeos_avatar_criar on storage.objects for insert to authenticated with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy lifeos_avatar_excluir on storage.objects for delete to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
