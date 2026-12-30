// Estado da casa: uma cópia local do que está no banco, atualizada em tempo real. O banco é sempre quem manda.
import { useSyncExternalStore } from 'preact/compat';
import { emPortugues, lerBanco, ligar } from './banco.js';
import { abrir } from './nucleo/cofre.js';
import { isoLocal, somaDias } from './nucleo/datas.js';
import { PRODUTOS } from './nucleo/catalogo.js';

const COPIA = 'mesa-copia', LIVRO_VISTO = 'mesa-livro';
export let db = null; const ouvintes = new Set();
const VAZIO = { fase: 'abrindo', eu: null, casa: null, itens: [], compras: [], marcas: [], preparos: [], plano: [], movimentos: [], config: null, nomes: {}, livro: null, livroFalta: false, online: true, recado: null, sinal: null };
let e = { ...VAZIO };
const por = (x) => { e = { ...e, ...x }; ouvintes.forEach((f) => f()); };
export const estado = () => e;
export const useCasa = () => useSyncExternalStore((f) => (ouvintes.add(f), () => ouvintes.delete(f)), estado);

/* ---------- recados ---------- */
let relogio;
export function recado(texto, acoes = [], tom = '') { clearTimeout(relogio); por({ recado: { texto, acoes, tom, id: Date.now() } }); relogio = setTimeout(() => por({ recado: null }), acoes.length ? 8000 : 3500); }
export const fecharRecado = () => { clearTimeout(relogio); por({ recado: null }); };
/** Executa, avisa o erro em português e devolve se deu certo. */
async function tentar(f) { try { const r = await f(); return r === undefined ? true : r; } catch (x) { recado(emPortugues(x), [], 'erro'); return false; } }
const ok = async (q) => { const { data, error } = await q; if (error) throw error; return data; };

/* ---------- leitura ---------- */
async function paginas(q, max) { let l = []; for (let i = 0; i < max; i++) { const p = await ok(q().range(i * 1000, i * 1000 + 999)); l = l.concat(p); if (p.length < 1000) break; } return l; }
const LER = {
  itens: () => paginas(() => db.from('mesa_itens').select('*').order('nome').order('id'), 3),
  compras: () => ok(db.from('mesa_compras').select('*').is('guardado_em', null).order('created_at')),
  marcas: () => ok(db.from('mesa_marcas').select('*')), preparos: () => ok(db.from('mesa_preparos').select('*').order('dia', { ascending: false }).order('created_at', { ascending: false }).limit(1000)),
  plano: () => ok(db.from('mesa_plano').select('*').gte('dia', somaDias(isoLocal(), -1)).order('dia')),
  // Seis meses bastam para aprender o ritmo das compras.
  movimentos: () => paginas(() => db.from('mesa_movimentos').select('*').gte('quando', somaDias(isoLocal(), -180)).order('id', { ascending: false }), 5),
  config: () => ok(db.from('mesa_config').select('*').maybeSingle()),
};
const vez = {}; // resposta antiga não pode passar por cima da nova
async function puxar(...quais) {
  const r = await Promise.all(quais.map(async (q) => { const n = (vez[q] = (vez[q] ?? 0) + 1); const d = await LER[q](); return vez[q] === n ? [q, d] : null; }));
  por({ ...Object.fromEntries(r.filter(Boolean)), online: true }); copiar();
}
const copiar = () => { try { const { eu, casa, itens, compras, marcas, preparos, plano, config, nomes, movimentos } = e; localStorage.setItem(COPIA, JSON.stringify({ eu, casa, itens, compras, marcas, preparos, plano, config, nomes, movimentos: movimentos.slice(0, 400) })); } catch { /* sem espaço: segue sem cópia */ } };
const TUDO = Object.keys(LER);
export const atualizar = async () => { try { await puxar(...TUDO); } catch (x) { if (/jwt/i.test(x?.message ?? '')) return sairDaqui(); por({ online: false }); } };

/* ---------- entrada ---------- */
let canal, pendentes = new Set(), espera;
export async function comecar(banco) {
  if (!banco) return por({ ...VAZIO, fase: 'conectar' });
  db = ligar(banco); db.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && e.eu) setTimeout(sairDaqui); });
  const { data, error } = await db.auth.getSession();
  if (data?.session) return entrou(data.session.user);
  // Sem internet a sessão pode não se renovar: mostra a última cópia, só para consulta.
  if (error && localStorage.getItem('mesa-sessao')) { const c = lerCopia(); if (c) { por({ ...c, fase: 'pronta', online: false }); abrirLivro(); return undefined; } }
  return por({ ...VAZIO, fase: 'entrar' });
}
const lerCopia = () => { try { return JSON.parse(localStorage.getItem(COPIA)); } catch { return null; } };
async function entrou(user) {
  const c = lerCopia(); if (c?.eu === user.id) { por({ ...c, fase: 'pronta' }); abrirLivro(); }
  try {
    const m = await ok(db.from('household_members').select('household_id, user_id')); if (!m.length) return por({ fase: 'semcasa', eu: user.id });
    const p = await ok(db.from('profiles').select('id, display_name')); por({ eu: user.id, casa: m[0].household_id, nomes: Object.fromEntries(p.map((x) => [x.id, x.display_name.split(' ')[0]])) });
    await puxar(...TUDO); por({ fase: 'pronta' }); await abrirLivro(); ouvir(); ligarSinal();
  } catch (x) { if (e.fase === 'pronta') por({ online: false }); else por({ fase: 'erro', erro: emPortugues(x) }); }
  return undefined;
}
export async function entrar(email, senha) { const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password: senha }); if (error) throw new Error(emPortugues(error)); await entrou(data.user); }
function sairDaqui() { canal?.unsubscribe(); canal = null; localStorage.removeItem(COPIA); por({ ...VAZIO, fase: 'entrar' }); }
export async function sair() { await db.auth.signOut({ scope: 'local' }); sairDaqui(); }

function ouvir() {
  canal?.unsubscribe(); canal = db.channel('mesa'); let jaLigou = false;
  for (const q of TUDO) canal.on('postgres_changes', { event: '*', schema: 'public', table: `mesa_${q}` }, () => { pendentes.add(q); clearTimeout(espera); espera = setTimeout(async () => { const p = [...pendentes]; pendentes = new Set(); try { await puxar(...p); if (p.includes('config')) abrirLivro(); } catch { por({ online: false }); } }, 120); });
  // "Conectado" chega antes de o banco começar a mandar mudanças: quando avisa que está pronto, relê o que passou no meio.
  canal.on('system', {}, (m) => { if (m.extension === 'postgres_changes' && m.status === 'ok') atualizar(); });
  canal.subscribe((s) => { if (s === 'SUBSCRIBED') { if (jaLigou) atualizar(); jaLigou = true; } });
}
// iPhone suspende o app em segundo plano: ao voltar, relê tudo.
let ultima = 0; const voltar = () => { if (document.visibilityState === 'visible' && db && e.fase === 'pronta' && Date.now() - ultima > 2000) { ultima = Date.now(); if (!canal && e.eu) comecarDeNovo(); else { atualizar(); if (canal && canal.state !== 'joined') ouvir(); } } };
// Rede de segurança: com o app aberto, confere uma vez por minuto.
if (typeof document !== 'undefined') setInterval(() => { if (document.visibilityState === 'visible' && canal && e.fase === 'pronta') atualizar(); }, 60000);
const comecarDeNovo = async () => { const { data } = await db.auth.getSession(); if (data?.session) entrou(data.session.user); };
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', voltar); addEventListener('online', voltar); addEventListener('offline', () => por({ online: false })); }

// Mantém o plano gratuito acordado. Se falhar, o app segue igual.
async function ligarSinal() { try { const b = lerBanco(); por({ sinal: await rpc('mesa_ligar_sinal', { p_url: b.url, p_chave: b.chave }) }); } catch { /* banco ainda sem a atualização */ } }

/* ---------- livro ---------- */
let arquivo; export const baixarLivro = async () => (arquivo ??= new Uint8Array(await (await fetch('./livro.bin')).arrayBuffer()));
async function abrirLivro() {
  const chave = e.config?.livro; if (!chave) return por({ livroFalta: true }); if (e.livro) return undefined;
  try { const claro = await abrir(await baixarLivro(), chave); if (!claro) return por({ livroFalta: true }); const l = JSON.parse(await new Response(new Blob([claro]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); por({ livro: l, livroFalta: false }); } catch { arquivo = undefined; }
  return undefined;
}
export const usarChave = (chave) => tentar(async () => {
  if (!(await abrir(await baixarLivro(), chave))) throw new Error('Este código não abre o livro. Confira letra por letra.');
  const novo = !e.config; await ok(db.from('mesa_config').upsert({ household_id: e.casa, livro: chave })); await puxar('config'); await abrirLivro();
  if (novo && e.livro) await salvarConfig({ evitar: e.livro.evitar });
});
export const livroVisto = () => localStorage.getItem(LIVRO_VISTO) === '1', marcarLivroVisto = () => localStorage.setItem(LIVRO_VISTO, '1');

/* ---------- ações ---------- */
const rpc = (n, a) => ok(db.rpc(n, a));
const muda = (quais, f) => tentar(async () => { const r = await f(); await puxar(...quais); return r ?? true; });
const E = ['itens', 'movimentos'];
export const desfazer = (m) => muda(E, () => rpc('mesa_desfazer', { p_movimento: m }));
export const adicionar = (itens, motivo) => muda([...E, 'compras'], () => rpc('mesa_adicionar', { p_itens: itens, p_motivo: motivo }));
export const listar = (itens) => muda(['compras'], () => rpc('mesa_listar', { p_itens: itens }));
const paraRepor = (i) => ({ nome: i.nome, chave: i.chave, quantidade: null, unidade: i.unidade, categoria: i.categoria, origem: 'acabou', origem_texto: 'Acabou' });
const jaNaLista = (i) => e.compras.some((c) => c.chave === i.chave && !c.comprado_em);
function avisarFim(i, m) {
  const v = { texto: 'Desfazer', f: () => desfazer(m) };
  recado(`${i.nome}: acabou.`, jaNaLista(i) ? [v] : [{ texto: 'Pôr na lista', forte: true, f: async () => { if (await listar([paraRepor(i)])) recado(`${i.nome} está na lista.`); } }, v]);
}
export async function acabou(i) { const m = await muda(E, () => rpc('mesa_acabou', { p_item: i.id })); if (typeof m === 'number') avisarFim(i, m); return m; }
export async function mudar(i, delta) {
  // Mostra na hora; se o banco recusar, a releitura desfaz.
  const antes = e.itens, q = Math.max(0, Math.round((Number(i.quantidade) + delta) * 1000) / 1000); por({ itens: e.itens.map((x) => (x.id === i.id ? { ...x, quantidade: q, acabou_em: q === 0 ? new Date().toISOString() : null } : x)) });
  const m = await muda(E, () => rpc('mesa_mudar', { p_item: i.id, p_delta: delta })); if (m === false) { por({ itens: antes }); return; }
  if (q === 0) avisarFim(i, m); else if (delta < 0) recado(`${i.nome}: menos ${String(-delta).replace('.', ',')} ${i.unidade}.`, [{ texto: 'Desfazer', f: () => desfazer(m) }]);
}
export const definir = (i, q, u) => muda(E, () => rpc('mesa_definir', { p_item: i.id, p_quantidade: q, p_unidade: u }));
export const editarItem = (i, campos) => muda(['itens'], () => ok(db.from('mesa_itens').update(campos).eq('id', i.id)));
export const tirarItem = (i) => muda(E, () => ok(db.from('mesa_itens').delete().eq('id', i.id)));
export const comprei = (c, sim) => { por({ compras: e.compras.map((x) => (x.id === c.id ? { ...x, comprado_em: sim ? new Date().toISOString() : null, comprado_por: sim ? e.eu : null } : x)) }); return muda(['compras'], () => rpc('mesa_comprei', { p_compra: c.id, p_sim: sim })); };
export const editarCompra = (c, campos) => muda(['compras'], () => ok(db.from('mesa_compras').update(campos).eq('id', c.id)));
export const tirarCompra = (c) => muda(['compras'], () => ok(db.from('mesa_compras').delete().eq('id', c.id)));
export const marcar = (receita, campos) => { const m = e.marcas.find((x) => x.receita === receita); return muda(['marcas'], () => ok(db.from('mesa_marcas').upsert({ household_id: e.casa, receita, favorita: !!m?.favorita, experimentar: !!m?.experimentar, nao_gostamos: !!m?.nao_gostamos, ...campos }))); };
export const preparar = (receita, dia, nota, comentario, baixas) => muda([...E, 'preparos'], () => rpc('mesa_preparar', { p_receita: receita, p_dia: dia, p_nota: nota, p_comentario: comentario, p_baixas: baixas }));
export const tirarPreparo = (p) => muda(['preparos'], () => ok(db.from('mesa_preparos').delete().eq('id', p.id)));
export const planejar = (dia, refeicao, receita) => muda(['plano'], () => ok(receita ? db.from('mesa_plano').upsert({ household_id: e.casa, dia, refeicao, receita }) : db.from('mesa_plano').delete().eq('dia', dia).eq('refeicao', refeicao)));
export const salvarConfig = (campos) => muda(['config'], () => ok(db.from('mesa_config').upsert({ household_id: e.casa, ...campos })));
export const exportar = async () => { const x = {}; for (const t of ['itens', 'compras', 'marcas', 'preparos', 'plano', 'movimentos', 'config']) x[t] = t === 'config' ? { ...e.config, livro: undefined } : await paginas(() => db.from(`mesa_${t}`).select('*'), 20); return JSON.stringify({ app: 'mesa-para-dois', quando: new Date().toISOString(), ...x }, null, 1); };

export const copiaGuardada = () => salvarConfig({ copia_em: new Date().toISOString() });
/** Falta cópia? Um mês desde a última, ou uma semana de uso sem nenhuma. */
export function pedirCopia(s) { if (!s.itens.length) return false; const u = s.config?.copia_em, dias = (q) => (Date.now() - new Date(q)) / 864e5; return u ? dias(u) >= 30 : s.movimentos.length > 0 && dias(s.movimentos.reduce((a, m) => (m.quando < a ? m.quando : a), s.movimentos[0].quando)) >= 7; }
export const restaurar = (copia) => muda([...TUDO], () => rpc('mesa_restaurar', { p_copia: copia }));

/* ---------- atalhos ---------- */
export const contexto = (s) => ({ itens: s.itens, marcas: s.marcas, preparos: s.preparos, evitar: s.config?.evitar ?? [], precos: s.config?.precos ?? {}, hoje: isoLocal() });
export const quem = (s, id) => (id ? (id === s.eu ? 'você' : s.nomes[id] ?? 'alguém') : 'alguém');
/** Item do estoque que recebe a compra: mesmo alimento, de preferência na mesma unidade. */
export const itemPara = (x, itens) => { const l = itens.filter((i) => i.chave === x.chave); return l.find((i) => i.unidade === x.unidade && !i.acabou_em) ?? l.find((i) => i.acabou_em) ?? l[0]; };
export const nomeDe = (k) => PRODUTOS[k]?.nome ?? k;
