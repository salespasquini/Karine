// Dados: Supabase é a fonte; o aparelho guarda uma cópia para abrir na hora e consultar sem internet.
import Dexie from 'dexie';
import { createClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { memoria } from './nucleo/stylist.js';
import { iso } from './nucleo/datas.js';

export const local = new Dexie('alinho');
local.version(1).stores({ copia: 'tabela', fotos: 'caminho', fila: 'id, criado' });
export const TABELAS = ['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens', 'perfil'];
export const PERFIL = { nome: '', estilos: [], cartela: '', cidade: null, rotina: {}, indices: {} };
const vazio = () => ({ pecas: [], looks: [], usos: [], reacoes: [], planos: [], viagens: [], perfil: PERFIL });

export let E = { ...vazio(), sessao: undefined, pronto: false, offline: false };
const ouvintes = new Set(); const muda = (p) => { E = { ...E, ...p }; ouvintes.forEach((f) => f(E)); };
export function useDados() { const [s, set] = useState(E); useEffect(() => { ouvintes.add(set); set(E); return () => ouvintes.delete(set); }, []); return s; }

// ---------- Conexão ----------
let sb = null;
export const conexao = () => (import.meta.env?.VITE_SUPABASE_URL ? { url: import.meta.env.VITE_SUPABASE_URL, chave: import.meta.env.VITE_SUPABASE_KEY, fixa: true } : JSON.parse(localStorage.getItem('alinho-conexao') || 'null'));
export function abrirConexao() { const c = conexao(); if (!c) return muda({ sessao: null }); sb = createClient(c.url, c.chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'alinho-sessao' } }); sb.auth.onAuthStateChange((ev, s) => { const antes = E.sessao?.user?.id; muda({ sessao: s }); if (s && s.user.id !== antes) setTimeout(() => iniciar(s.user.id), 0); }); }
export async function conectar(url, chave) {
  url = url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, ''); chave = chave.trim(); if (!/^https?:\/\/[^\s/]+$/.test(url)) throw new Error('O endereço deve ser parecido com https://abcd.supabase.co');
  // A chave secreta daria acesso total ao banco. Nunca pode ficar no aparelho.
  let papel = ''; try { papel = JSON.parse(atob(chave.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { /* chave no formato novo */ } if (chave.startsWith('sb_secret_') || papel === 'service_role') throw new Error('Esta é a chave secreta. Use a chave pública (publishable ou anon).');
  let r; try { r = await fetch(url + '/auth/v1/settings', { headers: { apikey: chave } }); } catch { throw new Error('Não consegui falar com esse endereço. Confira a URL e a internet.'); } if (!r.ok) throw new Error('O Supabase recusou essa chave. Copie de novo a chave pública.');
  localStorage.setItem('alinho-conexao', JSON.stringify({ url, chave })); abrirConexao();
}
export const desconectar = () => { localStorage.removeItem('alinho-conexao'); sb = null; muda({ sessao: null }); };
export async function entrar(email, senha) { const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha }); if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : /confirm/i.test(error.message) ? 'Conta ainda não confirmada. No Supabase, crie o acesso com “Auto Confirm User” marcado.' : 'Não consegui entrar: ' + error.message); }
export async function sair() { await sb.auth.signOut({ scope: 'local' }); await Promise.all([local.copia.clear(), local.fotos.clear(), local.fila.clear()]); localStorage.removeItem('alinho-dona'); urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); muda({ ...vazio(), pronto: false }); }
export async function trocarSenha(nova) { const { error } = await sb.auth.updateUser({ password: nova }); if (error) throw new Error(error.message); }

async function iniciar(uid) {
  if (localStorage.getItem('alinho-dona') !== uid) { await Promise.all([local.copia.clear(), local.fotos.clear()]); localStorage.setItem('alinho-dona', uid); }
  const c = await local.copia.toArray(); if (c.length) muda({ ...Object.fromEntries(c.map((x) => [x.tabela, x.linhas])), pronto: true }); await carregar();
}
async function ler(t) { if (t === 'perfil') { const { data, error } = await sb.from('perfil').select('*').maybeSingle(); if (error) throw error; return data || PERFIL; } const r = []; for (let i = 0; ; i += 1000) { const { data, error } = await sb.from(t).select('*').order('criado_em', { ascending: false }).order('id').range(i, i + 999); if (error) throw error; r.push(...data); if (data.length < 1000) return r; } }
let escritas = 0;
export async function carregar() {
  if (!sb || !E.sessao) return; const antes = escritas;
  try { const v = await Promise.all(TABELAS.map(ler)); if (antes !== escritas) return; const d = Object.fromEntries(TABELAS.map((t, i) => [t, v[i]])); muda({ ...d, pronto: true, offline: false, erroBanco: '' }); await Promise.all(TABELAS.map(copiar)); }
  catch (e) { const semTabela = /PGRST205|42P01|schema cache|does not exist/.test(`${e.code} ${e.message}`); muda({ offline: !semTabela, erroBanco: semTabela ? 'tabelas' : '', pronto: E.pronto || (!semTabela && !!(await local.copia.count())) }); }
}
const copiar = (t) => local.copia.put({ tabela: t, linhas: E[t] });
const falha = (e) => new Error(/fetch|network|load failed/i.test(e.message) ? 'Sem internet. Tente de novo quando a conexão voltar.' : 'Não consegui salvar: ' + e.message);

export async function inserir(t, linha) { escritas++; const { data, error } = await sb.from(t).insert(linha).select().single(); if (error) throw falha(error); muda({ [t]: [data, ...E[t]] }); copiar(t); return data; }
export async function atualizar(t, id, p) { escritas++; const antes = E[t]; muda({ [t]: antes.map((x) => (x.id === id ? { ...x, ...p } : x)) }); const { error } = await sb.from(t).update(p).eq('id', id); if (error) { const velho = antes.find((x) => x.id === id); muda({ [t]: E[t].map((x) => (x.id === id ? velho : x)) }); throw falha(error); } copiar(t); }
export async function remover(t, id) { escritas++; const { error } = await sb.from(t).delete().eq('id', id); if (error) throw falha(error); muda({ [t]: E[t].filter((x) => x.id !== id) }); copiar(t); }
export async function salvarPerfil(p) { escritas++; const antes = E.perfil; muda({ perfil: { ...antes, ...p } }); const { error } = await sb.from('perfil').upsert({ user_id: E.sessao.user.id, ...p }); if (error) { muda({ perfil: antes }); throw falha(error); } copiar('perfil'); }

// ---------- Fotos ----------
const urls = new Map(), pedindo = new Map(), bucket = () => sb.storage.from('closet');
export async function foto(caminho) {
  if (!caminho) return ''; if (urls.has(caminho)) return urls.get(caminho); if (pedindo.has(caminho)) return pedindo.get(caminho);
  const p = (async () => { let f = await local.fotos.get(caminho); if (!f) { const { data, error } = await bucket().download(caminho); if (error) throw error; f = { caminho, tipo: data.type, buf: await data.arrayBuffer() }; if (!caminho.includes('/original')) await local.fotos.put(f).catch(() => {}); } const u = URL.createObjectURL(new Blob([f.buf], { type: f.tipo })); urls.set(caminho, u); return u; })().finally(() => pedindo.delete(caminho)); pedindo.set(caminho, p); return p;
}
export const baixarFoto = async (c) => { const f = await local.fotos.get(c); if (f) return new Blob([f.buf], { type: f.tipo }); const { data, error } = await bucket().download(c); if (error) throw error; return data; };
export function useFoto(caminho) { const [u, set] = useState(() => urls.get(caminho) || ''); useEffect(() => { let vivo = true; set(urls.get(caminho) || ''); if (caminho) foto(caminho).then((x) => vivo && set(x)).catch(() => vivo && set('erro')); return () => { vivo = false; }; }, [caminho]); return u; }
async function enviar(pasta, nome, blob) { const ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[blob.type] || 'jpg', c = `${E.sessao.user.id}/${pasta}/${nome}.${ext}`, buf = await blob.arrayBuffer(); const { error } = await bucket().upload(c, new Blob([buf], { type: blob.type }), { contentType: blob.type, upsert: true, cacheControl: '31536000' }); if (error) throw falha(error); if (nome !== 'original') await local.fotos.put({ caminho: c, tipo: blob.type, buf }).catch(() => {}); return c; }
const COLUNAS = ['nome', 'categoria', 'tipo_acessorio', 'cor', 'hex', 'cores', 'estampa', 'tecido', 'modelagem', 'comprimento', 'gola', 'manga', 'salto', 'estilos', 'ocasioes', 'estacoes', 'formalidade', 'calor', 'detalhes', 'manuais', 'favorita', 'disponivel'];
export const soColunas = (f) => Object.fromEntries(COLUNAS.filter((c) => f[c] !== undefined).map((c) => [c, f[c]]));
export async function salvarPeca(i) {
  const id = i.id, [o, t, m] = await Promise.all([enviar(id, 'original', i.original), enviar(id, 'tratada', i.tratada), enviar(id, 'mini', i.miniatura)]);
  try { return await inserir('pecas', { id, ...soColunas(i.ficha), proporcao: i.proporcao, corte: i.corte || [0, 0, 1, 1], vetor: i.vetor || '', foto_original: o, foto_tratada: t, miniatura: m }); } catch (e) { await bucket().remove([o, t, m]).catch(() => {}); throw e; }
}
export async function trocarFoto(p, r) { const v = Date.now().toString(36), [t, m] = await Promise.all([enviar(p.id, 'tratada-' + v, r.tratada), enviar(p.id, 'mini-' + v, r.miniatura)]); const velhas = [p.foto_tratada, p.miniatura]; await atualizar('pecas', p.id, { foto_tratada: t, miniatura: m, proporcao: r.proporcao, corte: r.corte }); await bucket().remove(velhas).catch(() => {}); await local.fotos.bulkDelete(velhas); }
export async function excluirPeca(p) { await remover('pecas', p.id); const f = [p.foto_original, p.foto_tratada, p.miniatura].filter(Boolean); await bucket().remove(f).catch(() => {}); await local.fotos.bulkDelete(f); }

// ---------- Uso e aprendizado ----------
export const reagir = (tipo, pecas, extra = {}) => inserir('reacoes', { tipo, pecas, data: iso(), ...extra }).catch(() => {});
export async function usarLook({ pecas, ocasiao = '', look_id = null }, data = iso()) { if (E.usos.some((u) => u.data === data && [...u.pecas].sort().join() === [...pecas].sort().join())) return false; await inserir('usos', { data, pecas, ocasiao, look_id }); await reagir('usou', pecas, { ocasiao }); return true; }
export const salvarLook = (l, origem) => { const novo = inserir('looks', { nome: l.nome || '', pecas: l.pecas, composicao: l.composicao || [], ocasiao: l.ocasiao || '', estilo: l.estilo || '', justificativa: l.justificativa || '', observacoes: l.observacoes || '', origem }); if (origem !== 'manual') novo.then(() => reagir('salvou', l.pecas, { ocasiao: l.ocasiao || '' }), () => {}); return novo; };
export function useAmb(d) { const hoje = iso(), mem = useMemo(() => memoria({ ...d, hoje }), [d.usos, d.reacoes, d.looks, d.pecas, hoje]); return useMemo(() => ({ mem, perfil: d.perfil }), [mem, d.perfil]); }

// ---------- IA avançada (opcional, desligada até a chave ser configurada no Supabase) ----------
export async function pedirIA(corpo) { const { data, error } = await sb.functions.invoke('ia', { body: corpo }); if (error) { let m = ''; try { m = (await error.context.json()).erro; } catch { /* sem corpo */ } throw new Error(m || 'A IA avançada não respondeu.'); } return data; }
export const bruto = () => sb;
