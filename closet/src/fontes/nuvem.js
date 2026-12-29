// Fonte opcional: um projeto Supabase de quem usa o app, para ter o mesmo closet em mais de um aparelho.
import { createClient } from '@supabase/supabase-js';
let sb = null; let uid = () => '';
export const cliente = () => sb;
export function ligar(c, dono) { uid = dono; sb = createClient(c.url, c.chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'alinho-sessao' } }); return sb; }
export const desligar = () => { sb = null; };
const falha = (e) => new Error(/melhoria/.test(e.message) && /column|schema/i.test(e.message) ? 'Seu Supabase ainda não tem o campo das fotos melhoradas. Rode de novo o SQL do guia; nada é apagado.' : /fetch|network|load failed/i.test(e.message) ? 'Sem internet. Tente de novo quando a conexão voltar.' : e.statusCode === '402' || e.status === 402 || /exceed|quota|restrict/i.test(e.message) ? 'O espaço gratuito do Supabase acabou. Não pague: em Ajustes, toque em “Trazer tudo para este aparelho”.' : 'Não consegui salvar: ' + e.message);
const ok = async (p) => { const { data, error } = await p; if (error) throw falha(error); return data; };
const fotos = () => sb.storage.from('closet');
export const nuvem = {
  local: false, dono: () => uid(),
  async ler(t) { if (t === 'perfil') { const { data, error } = await sb.from('perfil').select('*').maybeSingle(); if (error) throw error; return data; } const r = []; for (let i = 0; ; i += 1000) { const { data, error } = await sb.from(t).select('*').order('criado_em', { ascending: false }).order('id').range(i, i + 999); if (error) throw error; r.push(...data); if (data.length < 1000) return r; } },
  inserir: (t, l) => ok(sb.from(t).insert(l).select().single()),
  atualizar: (t, id, p) => ok(sb.from(t).update(p).eq('id', id)),
  remover: (t, id) => ok(sb.from(t).delete().eq('id', id)),
  perfil: (p) => ok(sb.from('perfil').upsert({ ...p, user_id: uid() })),
  juntar: (t, ls) => ok(sb.from(t).upsert(ls)),
  gravarFoto: async (c, blob) => { await ok(fotos().upload(c, new Blob([await blob.arrayBuffer()], { type: blob.type }), { contentType: blob.type, upsert: true, cacheControl: '31536000' })); },
  lerFoto: (c) => ok(fotos().download(c)),
  apagarFotos: (cs) => fotos().remove(cs),
};
