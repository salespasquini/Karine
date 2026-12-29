// Dados: por padrão tudo mora no aparelho (fontes/aparelho.js). Quem quiser pode usar o próprio Supabase (fontes/nuvem.js);
// nesse caso o aparelho guarda uma cópia para abrir na hora e consultar sem internet.
import Dexie from 'dexie';
import { aparelho, apagarTudo, traduzir } from './fontes/aparelho.js';
import { desligar, ligar, nuvem } from './fontes/nuvem.js';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { memoria } from './nucleo/stylist.js';
import { iso } from './nucleo/datas.js';

export const local = new Dexie('alinho');
local.version(1).stores({ copia: 'tabela', fotos: 'caminho', fila: 'id, criado' });
local.version(2).stores({ melhorias: 'id' });
export const TABELAS = ['pecas', 'looks', 'usos', 'reacoes', 'planos', 'viagens', 'perfil'];
export const PERFIL = { nome: '', estilos: [], cartela: '', cidade: null, rotina: {}, indices: {} };
const vazio = () => ({ pecas: [], looks: [], usos: [], reacoes: [], planos: [], viagens: [], perfil: PERFIL });

export let E = { ...vazio(), sessao: undefined, pronto: false, offline: false };
const ouvintes = new Set(); const muda = (p) => { E = { ...E, ...p }; ouvintes.forEach((f) => f(E)); };
export function useDados() { const [s, set] = useState(E); useEffect(() => { ouvintes.add(set); set(E); return () => ouvintes.delete(set); }, []); return s; }

// ---------- Conexão ----------
let B = aparelho, sb = null;
export const conexao = () => JSON.parse(localStorage.getItem('alinho-conexao') || 'null');
// Quem já tinha conectado um Supabase continua nele até escolher trazer tudo para o aparelho
export const modo = () => localStorage.getItem('alinho-modo') || (conexao() ? 'nuvem' : '');
export const noAparelho = () => modo() === 'aparelho';
const LOCAL = { user: { id: 'aparelho', email: '' } };
export async function usarAparelho() { localStorage.setItem('alinho-modo', 'aparelho'); B = aparelho; navigator.storage?.persist?.(); muda({ ...vazio(), sessao: LOCAL, pronto: false, offline: false, erroBanco: '' }); await carregar(); }
export function abrirConexao() { if (noAparelho()) return usarAparelho(); const c = conexao(); if (!c) return muda({ sessao: null }); B = nuvem; sb = ligar(c, () => E.sessao.user.id); sb.auth.onAuthStateChange((ev, s) => { if (B !== nuvem) return; const antes = E.sessao?.user?.id; muda({ sessao: s }); if (s && s.user.id !== antes) setTimeout(() => iniciar(s.user.id), 0); }); }
export async function conectar(url, chave) {
  url = url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, ''); chave = chave.trim(); if (!/^https?:\/\/[^\s/]+$/.test(url)) throw new Error('O endereço deve ser parecido com https://abcd.supabase.co');
  // A chave secreta daria acesso total ao banco. Nunca pode ficar no aparelho.
  let papel = ''; try { papel = JSON.parse(atob(chave.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { /* chave no formato novo */ } if (chave.startsWith('sb_secret_') || papel === 'service_role') throw new Error('Esta é a chave secreta. Use a chave pública (publishable ou anon).');
  let r; try { r = await fetch(url + '/auth/v1/settings', { headers: { apikey: chave } }); } catch { throw new Error('Não consegui falar com esse endereço. Confira a URL e a internet.'); } if (!r.ok) throw new Error('O Supabase recusou essa chave. Copie de novo a chave pública.');
  localStorage.setItem('alinho-conexao', JSON.stringify({ url, chave })); localStorage.setItem('alinho-modo', 'nuvem'); abrirConexao();
}
export const desconectar = () => { localStorage.removeItem('alinho-conexao'); localStorage.removeItem('alinho-modo'); desligar(); sb = null; muda({ sessao: null }); };
export async function entrar(email, senha) { const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha }); if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : /confirm/i.test(error.message) ? 'Conta ainda não confirmada. No Supabase, crie o acesso com “Auto Confirm User” marcado.' : 'Não consegui entrar: ' + error.message); }
export async function sair() { await sb.auth.signOut({ scope: 'local' }); await Promise.all([local.copia.clear(), local.fotos.clear(), local.fila.clear(), local.melhorias.clear()]); localStorage.removeItem('alinho-dona'); urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); muda({ ...vazio(), pronto: false }); }
export async function trocarSenha(nova) { const { error } = await sb.auth.updateUser({ password: nova }); if (error) throw new Error(error.message); }

async function iniciar(uid) {
  if (localStorage.getItem('alinho-dona') !== uid) { await Promise.all([local.copia.clear(), local.fotos.clear()]); localStorage.setItem('alinho-dona', uid); }
  const c = await local.copia.toArray(); if (c.length) muda({ ...Object.fromEntries(c.map((x) => [x.tabela, x.linhas])), pronto: true }); await carregar();
}
const ler = async (t) => (await B.ler(t)) || PERFIL;
let escritas = 0;
export async function carregar() {
  if (!E.sessao) return; const antes = escritas;
  try { const v = await Promise.all(TABELAS.map(ler)); if (antes !== escritas) return; const d = Object.fromEntries(TABELAS.map((t, i) => [t, v[i]])); muda({ ...d, pronto: true, offline: false, erroBanco: '' }); await Promise.all(TABELAS.map(copiar)); }
  catch (e) { if (B.local) return muda({ erroBanco: 'aparelho', erroTexto: traduzir(e).message }); const semTabela = /PGRST205|42P01|schema cache|does not exist/.test(`${e.code} ${e.message}`); muda({ offline: !semTabela, erroBanco: semTabela ? 'tabelas' : '', pronto: E.pronto || (!semTabela && !!(await local.copia.count())) }); }
}
const copiar = (t) => !B.local && local.copia.put({ tabela: t, linhas: E[t] });
// Conta o que mudou desde o último backup, para lembrar na hora certa
const contar = (t) => { if (B.local && ['pecas', 'looks', 'viagens'].includes(t)) localStorage.setItem('alinho-mudancas', +(localStorage.getItem('alinho-mudancas') || 0) + 1); };

export async function inserir(t, linha) { escritas++; const data = await B.inserir(t, linha); muda({ [t]: [data, ...E[t]] }); copiar(t); contar(t); return data; }
export async function atualizar(t, id, p) { escritas++; const antes = E[t]; muda({ [t]: antes.map((x) => (x.id === id ? { ...x, ...p } : x)) }); try { await B.atualizar(t, id, p); } catch (e) { const velho = antes.find((x) => x.id === id); muda({ [t]: E[t].map((x) => (x.id === id ? velho : x)) }); throw e; } copiar(t); contar(t); }
export async function remover(t, id) { escritas++; await B.remover(t, id); const solta = (l) => l.map((x) => (x.look_id === id ? { ...x, look_id: null } : x)); muda({ [t]: E[t].filter((x) => x.id !== id), ...(t === 'looks' ? { usos: solta(E.usos), planos: solta(E.planos) } : {}) }); copiar(t); contar(t); }
export async function salvarPerfil(p) { escritas++; const antes = E.perfil; muda({ perfil: { ...antes, ...p } }); try { await B.perfil(p); } catch (e) { muda({ perfil: antes }); throw e; } copiar('perfil'); }
export const fonte = () => B;

// ---------- Fotos ----------
const urls = new Map(), pedindo = new Map();
export async function foto(caminho) {
  if (!caminho) return ''; if (urls.has(caminho)) return urls.get(caminho); if (pedindo.has(caminho)) return pedindo.get(caminho);
  const p = (async () => { const b = await baixarFoto(caminho, true), u = URL.createObjectURL(b); urls.set(caminho, u); return u; })().finally(() => pedindo.delete(caminho)); pedindo.set(caminho, p); return p;
}
export async function baixarFoto(c, guardar) { if (B.local) return B.lerFoto(c); const f = await local.fotos.get(c); if (f) return new Blob([f.buf], { type: f.tipo }); const b = await B.lerFoto(c); if (guardar && !c.includes('/original')) await local.fotos.put({ caminho: c, tipo: b.type, buf: await b.arrayBuffer() }).catch(() => {}); return b; }
export function useFoto(caminho) { const [u, set] = useState(() => urls.get(caminho) || ''); useEffect(() => { let vivo = true; set(urls.get(caminho) || ''); if (caminho) foto(caminho).then((x) => vivo && set(x)).catch(() => vivo && set('erro')); return () => { vivo = false; }; }, [caminho]); return u; }
async function enviar(pasta, nome, blob) { const ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[blob.type] || 'jpg', c = `${B.dono()}/${pasta}/${nome}.${ext}`; await B.gravarFoto(c, blob); if (!B.local && nome !== 'original') await local.fotos.put({ caminho: c, tipo: blob.type, buf: await blob.arrayBuffer() }).catch(() => {}); return c; }
const tirarFotos = async (cs) => { await B.apagarFotos(cs); if (!B.local) await local.fotos.bulkDelete(cs); };
const COLUNAS = ['nome', 'categoria', 'tipo_acessorio', 'cor', 'hex', 'cores', 'estampa', 'tecido', 'modelagem', 'comprimento', 'gola', 'manga', 'salto', 'estilos', 'ocasioes', 'estacoes', 'formalidade', 'calor', 'detalhes', 'manuais', 'favorita', 'disponivel'];
export const soColunas = (f) => Object.fromEntries(COLUNAS.filter((c) => f[c] !== undefined).map((c) => [c, f[c]]));
// Todos os arquivos de uma peça: original, foto em uso e, se foi melhorada, o recorte anterior
export const arquivosDe = (p) => [p.foto_original, p.foto_tratada, p.miniatura, p.melhoria?.recorte, p.melhoria?.mini].filter(Boolean);
export async function salvarPeca(i) {
  const id = i.id, m = i.melhoria, [o, t, n, b, bm] = await Promise.all([enviar(id, 'original', i.original), enviar(id, 'tratada', i.tratada), enviar(id, 'mini', i.miniatura), m && enviar(id, 'recorte', i.base), m && enviar(id, 'recorte-mini', i.baseMini)]);
  try { return await inserir('pecas', { id, ...soColunas(i.ficha), proporcao: i.proporcao, corte: i.corte || [0, 0, 1, 1], vetor: i.vetor || '', foto_original: o, foto_tratada: t, miniatura: n, ...(m ? { melhoria: { ...m, recorte: b, mini: bm } } : {}) }); } catch (e) { await tirarFotos([o, t, n, b, bm].filter(Boolean)).catch(() => {}); throw e; }
}
const trocarArquivos = async (p, r, campos) => { const v = Date.now().toString(36), [t, m] = await Promise.all([enviar(p.id, 'tratada-' + v, r.tratada), enviar(p.id, 'mini-' + v, r.miniatura)]); const n = { foto_tratada: t, miniatura: m, proporcao: r.proporcao, ...campos }; try { await atualizar('pecas', p.id, n); } catch (e) { await tirarFotos([t, m]).catch(() => {}); throw e; } const fica = arquivosDe({ ...p, ...n }); await tirarFotos(arquivosDe(p).filter((c) => !fica.includes(c))).catch(() => {}); };
// Recorte refeito à mão: vale a partir da original, então uma melhoria antiga deixa de fazer sentido
export const trocarFoto = (p, r) => trocarArquivos(p, r, { corte: r.corte, ...(p.melhoria ? { melhoria: null } : {}) });
// Só roda depois da sua aprovação. A original e o recorte anterior continuam guardados.
export const aprovarMelhoria = (p, r) => trocarArquivos(p, r, { melhoria: { recorte: p.melhoria?.recorte || p.foto_tratada, mini: p.melhoria?.mini || p.miniatura, proporcao: p.melhoria?.proporcao || p.proporcao, ajustes: r.ajustes, em: iso() } });
export async function desfazerMelhoria(p) { const m = p.melhoria, n = { foto_tratada: m.recorte, miniatura: m.mini, proporcao: m.proporcao, melhoria: null }; await atualizar('pecas', p.id, n); await tirarFotos([p.foto_tratada, p.miniatura]).catch(() => {}); }
export async function excluirPeca(p) { await remover('pecas', p.id); await tirarFotos(arquivosDe(p)).catch(() => {}); }

// ---------- Uso e aprendizado ----------
export const reagir = (tipo, pecas, extra = {}) => inserir('reacoes', { tipo, pecas, data: iso(), ...extra }).catch(() => {});
export async function usarLook({ pecas, ocasiao = '', look_id = null }, data = iso()) { if (E.usos.some((u) => u.data === data && [...u.pecas].sort().join() === [...pecas].sort().join())) return false; await inserir('usos', { data, pecas, ocasiao, look_id }); await reagir('usou', pecas, { ocasiao }); return true; }
export const salvarLook = (l, origem) => { const novo = inserir('looks', { nome: l.nome || '', pecas: l.pecas, composicao: l.composicao || [], ocasiao: l.ocasiao || '', estilo: l.estilo || '', justificativa: l.justificativa || '', observacoes: l.observacoes || '', origem }); if (origem !== 'manual') novo.then(() => reagir('salvou', l.pecas, { ocasiao: l.ocasiao || '' }), () => {}); return novo; };
export function useAmb(d) { const hoje = iso(), mem = useMemo(() => memoria({ ...d, hoje }), [d.usos, d.reacoes, d.looks, d.pecas, hoje]); return useMemo(() => ({ mem, perfil: d.perfil }), [mem, d.perfil]); }

// ---------- Da nuvem para o aparelho ----------
// Copia tudo e confere antes de trocar. Nada é apagado no Supabase.
export async function trazerParaAparelho(andar) {
  const linhas = Object.fromEntries(await Promise.all(TABELAS.map(async (t) => [t, await nuvem.ler(t)]))), limpa = ({ user_id: _, ...x }) => x, cs = linhas.pecas.flatMap(arquivosDe); let n = 0;
  for (const c of cs) { await aparelho.gravarFoto(c, await baixarFoto(c)); andar(++n / cs.length); }
  for (const t of TABELAS) if (t === 'perfil') { if (linhas.perfil) await aparelho.perfil(limpa(linhas.perfil)); } else await aparelho.juntar(t, linhas[t].map(limpa));
  const ok = await Promise.all(TABELAS.filter((t) => t !== 'perfil').map(async (t) => { const tem = new Set((await aparelho.ler(t)).map((x) => x.id)); return linhas[t].every((x) => tem.has(x.id)); })); if (ok.includes(false)) throw new Error('A cópia não ficou completa. Nada mudou; tente de novo.');
  await usarAparelho(); await sb?.auth.signOut({ scope: 'local' }).catch(() => {}); localStorage.removeItem('alinho-conexao'); desligar(); sb = null; await Promise.all([local.copia.clear(), local.fotos.clear()]); return linhas.pecas.length;
}
export async function zerarAparelho() { await apagarTudo(); await local.fila.clear(); await local.melhorias.clear(); for (const k of ['alinho-modo', 'alinho-backup', 'alinho-mudancas']) localStorage.removeItem(k); }
