// Fila de melhorias: prepara versões melhores das fotos e espera sua aprovação. Nada muda no closet até você aprovar.
import { useEffect, useState } from 'preact/hooks';
import { E, aprovarMelhoria, baixarFoto, local } from './dados.js';
import { descansar, itemDaFila, melhorarItem, ocupada, quandoTerminar, visao } from './fila.js';
import { CAT } from './nucleo/vocabulario.js';
import { VARIANTES } from './visao/melhorar.js';
let M = { itens: [] }; const ouv = new Set(), avisa = (itens) => { M = { itens }; ouv.forEach((f) => f(M)); };
export function useMelhorias() { const [s, set] = useState(M); useEffect(() => { ouv.add(set); set(M); return () => ouv.delete(set); }, []); return s; }
export const automatica = () => localStorage.getItem('alinho-melhorar') !== '0';
export const usarAutomatica = (v) => localStorage.setItem('alinho-melhorar', v ? '1' : '0');
const BL = ['tratada', 'miniatura'], acha = (id) => M.itens.find((i) => i.id === id);
async function gravar(i) { const o = { ...i }; delete o.url; for (const k of BL) if (i[k]) o[k] = { t: i[k].type, b: await i[k].arrayBuffer() }; if (acha(i.id)) await local.melhorias.put(o).catch((e) => console.warn('melhorias', e)); }
const muda = async (id, p) => { if (!acha(id)) return; avisa(M.itens.map((i) => (i.id === id ? { ...i, ...p } : i))); await gravar(acha(id)); };
// A mesma melhoria serve para uma foto ainda na revisão ou para uma peça que já está no closet
export function alvo(id) {
  const f = itemDaFila(id); if (f) return f.ficha && !f.semRecorte ? { id, nome: f.ficha.nome, ficha: f.ficha, original: f.original, recorte: f.base || f.tratada, mini: f.baseMini || f.miniatura, corte: f.corte, melhoria: f.melhoria } : null;
  const p = E.pecas.find((x) => x.id === id); return p ? { id, peca: p, nome: p.nome, ficha: p, original: p.foto_original, recorte: p.melhoria?.recorte || p.foto_tratada, mini: p.melhoria?.mini || p.miniatura, corte: p.corte, melhoria: p.melhoria } : null;
}
const comoBlob = (x) => (x instanceof Blob ? x : baixarFoto(x));
let rodando = false;
async function andar() {
  if (rodando) return; rodando = true;
  for (;;) {
    const i = M.itens.find((x) => x.estado === 'espera'); if (!i) break; const a = alvo(i.id); if (!a) { await tirar(i.id); continue; }
    while (ocupada()) await new Promise((r) => setTimeout(r, 1500)); // fotos novas passam na frente
    await muda(i.id, { estado: 'fazendo' });
    try { const [original, recorte] = await Promise.all([comoBlob(a.original), comoBlob(a.recorte)]), ficha = a.ficha, r = await visao('melhorar', { original, recorte, corte: a.corte, ficha: { categoria: ficha.categoria, tecido: ficha.tecido, estampa: ficha.estampa, cores: ficha.cores }, grupo: CAT[ficha.categoria].grupo, variante: i.variante || 0, manual: i.manual });
      await muda(i.id, r.semRecorte ? { estado: 'erro', erro: 'A foto está sem recorte. Ajuste o recorte e tente de novo.' } : { estado: 'pronta', erro: '', ...r, url: URL.createObjectURL(r.miniatura) }); } catch (e) { console.warn('melhorar', e); await muda(i.id, { estado: 'erro', erro: 'Não consegui melhorar esta foto. A original continua como estava.' }); }
  } rodando = false; descansar();
}
export async function pedirMelhorias(ids) { const novos = ids.filter((id) => !acha(id) && alvo(id)).map((id) => ({ id, criado: Date.now(), estado: 'espera', variante: 0 })); if (novos.length) { avisa([...M.itens, ...novos]); for (const i of novos) await gravar(i); } andar(); return novos.length; }
export async function refazer(id, { variante, manual } = {}) { const p = { estado: 'espera', erro: '', variante: variante ?? acha(id)?.variante ?? 0, manual: manual || null }; if (!acha(id)) avisa([...M.itens, { id, criado: Date.now(), ...p }]); await muda(id, p); andar(); }
export const outraVersao = (id) => refazer(id, { variante: ((acha(id)?.variante || 0) + 1) % VARIANTES.length });
export async function tirar(id) { avisa(M.itens.filter((i) => i.id !== id)); await local.melhorias.delete(id); }
export async function aprovar(id) { const r = acha(id), a = alvo(id); if (!r || r.estado !== 'pronta') return; if (a) await (a.peca ? aprovarMelhoria(a.peca, r) : melhorarItem(id, r)); await tirar(id); }
export async function retomarMelhorias() {
  const l = []; for (const o of await local.melhorias.toArray()) alvo(o.id) ? l.push(o) : await local.melhorias.delete(o.id);
  avisa(l.sort((a, b) => a.criado - b.criado).map((o) => { const i = { ...o }; for (const k of BL) if (o[k]) i[k] = new Blob([o[k].b], { type: o[k].t }); if (i.miniatura) i.url = URL.createObjectURL(i.miniatura); if (i.estado === 'fazendo') { i.quedas = (i.quedas || 0) + 1; i.estado = i.quedas > 1 ? 'erro' : 'espera'; if (i.quedas > 1) i.erro = 'O app fechou ao tratar esta foto, então parei. A foto continua como estava.'; } return i; }));
  for (const i of M.itens) if (i.quedas) await gravar(i);
  if (M.itens.some((i) => i.estado === 'espera')) andar();
}
// Some com melhorias de fotos descartadas ou peças excluídas
export const vivas = (m) => m.itens.filter((i) => alvo(i.id));
quandoTerminar((ids) => { if (automatica() && ids.length) pedirMelhorias(ids); });
